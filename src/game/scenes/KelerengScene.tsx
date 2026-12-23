"use client";

import { useFrame } from "@react-three/fiber";
import { useBeforePhysicsStep, type RapierRigidBody } from "@react-three/rapier";
import { useCallback, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { ARENA, PHYSICS } from "@/config/arena";
import { BOT_LOOK } from "@/config/character";
import { getShooter, GOLD_LOOK, TARGET_LOOKS, type ShooterSpec } from "@/config/marbles";
import { controls, resetAim, resetControls } from "@/game/controls/controlState";
import { updateLocalInput, WALK_SPEED } from "@/game/controls/localInput";
import { canHumanShoot, usePointerAim } from "@/game/controls/usePointerAim";
import { planBotShot, type BotPlan } from "@/game/marble/bot";
import { MarbleBody } from "@/game/marble/MarbleBody";
import type { PlayerIndex, ShotCommand, TargetMarble } from "@/game/marble/rules";
import { angleDelta, TurnActors, type TurnActorsHandle } from "@/game/marble/TurnActors";
import { Arena } from "@/game/physics/Arena";
import { playFanfare, playFlick, playScore } from "@/lib/audio";
import { useGame } from "@/store/game";
import { useSettings } from "@/store/settings";
import { applyRollingResistance } from "@/shared/rolling";
import { shotFromAim } from "@/shared/shot";

const SHOOTER_KEY = -1;

interface Shot {
  id: number;
  player: PlayerIndex;
  position: [number, number, number];
  velocity: [number, number, number];
}

interface Spot {
  angle: number;
  radius: number;
}

interface Bot {
  plan: BotPlan | null;
  wait: number;
}

const damp = THREE.MathUtils.damp;

/**
 * @react-three/rapier never calls a callback ref with null, so removed bodies
 * must be dropped here; touching one crashes the WebAssembly module.
 */
function pruneRemoved(bodies: Map<number, RapierRigidBody>) {
  for (const [id, body] of bodies) if (!body.isValid()) bodies.delete(id);
}

function TargetBody({ marble, register }: { marble: TargetMarble; register: (id: number, body: RapierRigidBody | null) => void }) {
  const ref = useCallback((body: RapierRigidBody | null) => register(marble.id, body), [marble.id, register]);
  const gold = marble.points > 1;
  return (
    <MarbleBody
      name={String(marble.id)}
      look={gold ? GOLD_LOOK : TARGET_LOOKS[marble.id % TARGET_LOOKS.length]}
      metal={gold}
      radius={PHYSICS.targetRadius}
      density={2.5}
      position={[marble.x, PHYSICS.targetRadius + 0.001, marble.z]}
      register={ref}
    />
  );
}

function ShooterBody({
  shot,
  spec,
  register,
}: {
  shot: Shot;
  spec: ShooterSpec;
  register: (id: number, body: RapierRigidBody | null) => void;
}) {
  const ref = useCallback((body: RapierRigidBody | null) => register(SHOOTER_KEY, body), [register]);
  return (
    <MarbleBody
      name="shooter"
      look={spec.look}
      radius={spec.radius}
      density={spec.density}
      position={shot.position}
      velocity={shot.velocity}
      register={ref}
    />
  );
}

export function KelerengScene() {
  usePointerAim();

  const matchId = useGame((s) => s.matchId);
  const targets = useGame((s) => s.match.targets);
  const mode = useGame((s) => s.match.mode);
  const phase = useGame((s) => s.phase);
  const playerLook = useSettings((s) => s.look);
  const playerShooter = useSettings((s) => s.shooter);

  const spec = getShooter(playerShooter);
  const botSpec = getShooter(playerShooter === "susu" ? "bening" : "susu");

  const [shot, setShot] = useState<Shot | null>(null);
  const bodies = useRef(new Map<number, RapierRigidBody>());
  const register = useCallback((id: number, body: RapierRigidBody | null) => {
    if (body) bodies.current.set(id, body);
  }, []);

  const rolling = useRef({ time: 0, still: 0, knocked: new Set<number>(), done: true });
  const turn = useRef<PlayerIndex>(0);
  const spots = useRef<Spot[]>([
    { angle: 0, radius: 4.3 },
    { angle: 2.1, radius: 5.6 },
  ]);
  const bot = useRef<Bot>({ plan: null, wait: 0 });
  const celebrated = useRef(false);
  const actors = useRef<TurnActorsHandle>(null);

  useEffect(() => {
    resetControls();
    return resetControls;
  }, [matchId]);

  const fire = useCallback(
    (command: ShotCommand, player: PlayerIndex, shooter: ShooterSpec) => {
      const speed = PHYSICS.minShotSpeed + command.power * (shooter.maxSpeed - PHYSICS.minShotSpeed);
      const dx = Math.sin(command.heading);
      const dz = Math.cos(command.heading);
      rolling.current = { time: 0, still: 0, knocked: new Set(), done: false };
      setShot({
        id: performance.now(),
        player,
        position: [command.originX, shooter.radius + 0.01, command.originZ],
        velocity: [dx * speed, 0, dz * speed],
      });
      playFlick(command.power);
      useGame.getState().shotFired();
    },
    [],
  );

  // Rolling resistance: real marbles slow down on dirt, ideal spheres never do.
  useBeforePhysicsStep(() => {
    pruneRemoved(bodies.current);
    for (const [id, body] of bodies.current) {
      const radius = id === SHOOTER_KEY ? (turn.current === 0 ? spec.radius : botSpec.radius) : PHYSICS.targetRadius;
      applyRollingResistance(body, radius, PHYSICS.rollingDeceleration, PHYSICS.timeStep);
    }
  });

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const game = useGame.getState();
    const { match, paused } = game;
    pruneRemoved(bodies.current);

    // Hand the controls over when the turn changes.
    if (game.phase === "aim" && match.turn !== turn.current) {
      spots.current[turn.current] = { angle: controls.standAngle, radius: controls.standRadius };
      turn.current = match.turn;
      const next = spots.current[match.turn];
      controls.standAngle = next.angle;
      controls.standRadius = Math.min(next.radius, ARENA.standMax);
      resetAim();
      bot.current = { plan: null, wait: 0 };
    }

    const active = turn.current;
    const activeSpec = active === 0 ? spec : botSpec;
    const botTurn = match.mode === "versus" && active === 1;
    let walking = false;

    if (!paused && game.phase === "aim" && match.turn === active) {
      if (botTurn) {
        walking = runBot(delta);
      } else {
        walking = updateLocalInput(delta);
        if (controls.fireRequested && canHumanShoot()) {
          fire(command(), 0, spec);
          controls.fireRequested = false;
        }
      }
    }

    updateRoll(paused ? 0 : delta);
    updateScene(delta, active, activeSpec, walking);

    if (game.phase === "over" && !celebrated.current) {
      celebrated.current = true;
      playFanfare();
    } else if (game.phase !== "over") {
      celebrated.current = false;
    }
  });

  function command(): ShotCommand {
    return shotFromAim({
      angle: controls.standAngle,
      radius: controls.standRadius,
      offset: controls.aimOffset,
      power: controls.power,
    });
  }

  function livePositions(): TargetMarble[] {
    return useGame.getState().match.targets.map((target) => {
      const position = bodies.current.get(target.id)?.translation();
      return position ? { ...target, x: position.x, z: position.z } : target;
    });
  }

  function runBot(delta: number) {
    const state = bot.current;
    if (!state.plan) {
      state.plan = planBotShot(livePositions(), {
        standRadius: 4.3,
        handReach: ARENA.handReach,
        maxSpeed: botSpec.maxSpeed,
        minSpeed: PHYSICS.minShotSpeed,
        deceleration: PHYSICS.rollingDeceleration,
        jitter: 0.045,
      });
      state.wait = 0;
    }
    const { standAngle, shot: planned } = state.plan;

    const gap = angleDelta(controls.standAngle, standAngle);
    const radiusGap = 4.3 - controls.standRadius;
    if (Math.abs(gap) > 0.02 || Math.abs(radiusGap) > 0.03) {
      const step = (WALK_SPEED * delta) / controls.standRadius;
      controls.standAngle += THREE.MathUtils.clamp(gap, -step, step);
      controls.standRadius += THREE.MathUtils.clamp(radiusGap, -WALK_SPEED * delta, WALK_SPEED * delta);
      return true;
    }

    state.wait += delta;
    const offset = angleDelta(standAngle + Math.PI, planned.heading);
    controls.aimOffset = damp(controls.aimOffset, offset, 6, delta);
    if (state.wait > 0.7) controls.power = Math.min(planned.power, ((state.wait - 0.7) / 0.9) * planned.power);
    if (state.wait > 1.9) {
      controls.aimOffset = offset;
      controls.power = planned.power;
      fire(command(), 1, botSpec);
      state.plan = null;
    }
    return false;
  }

  function updateRoll(delta: number) {
    const roll = rolling.current;
    if (roll.done || delta === 0 || useGame.getState().phase !== "rolling") return;
    const shooterBody = bodies.current.get(SHOOTER_KEY);
    if (!shooterBody) return;
    roll.time += delta;

    let fastest = 0;
    for (const body of bodies.current.values()) {
      const v = body.linvel();
      fastest = Math.max(fastest, Math.hypot(v.x, v.y, v.z));
    }

    for (const target of useGame.getState().match.targets) {
      const position = bodies.current.get(target.id)?.translation();
      if (!position || roll.knocked.has(target.id)) continue;
      if (Math.hypot(position.x, position.z) > ARENA.circleRadius) {
        roll.knocked.add(target.id);
        playScore();
      }
    }

    roll.still = fastest < PHYSICS.restSpeed ? roll.still + delta : 0;
    if ((roll.time > 0.5 && roll.still > 0.35) || roll.time > PHYSICS.maxRollSeconds) {
      roll.done = true;
      const position = shooterBody.translation();
      // Stop stragglers so nothing keeps rolling during the next turn.
      for (const body of bodies.current.values()) {
        body.setLinvel({ x: 0, y: 0, z: 0 }, false);
        body.setAngvel({ x: 0, y: 0, z: 0 }, false);
      }
      resetAim();
      setShot(null);
      useGame.getState().finishShot({
        knockedIds: [...roll.knocked],
        shooterStayedInside: Math.hypot(position.x, position.z) < ARENA.circleRadius,
      });
    }
  }

  function updateScene(delta: number, active: PlayerIndex, activeSpec: ShooterSpec, walking: boolean) {
    const ready = useGame.getState().phase === "aim" && useGame.getState().match.turn === active;
    const marbles = [...bodies.current].map(([id, body]) => {
      const p = body.translation();
      return { x: p.x, z: p.z, radius: id === SHOOTER_KEY ? activeSpec.radius : PHYSICS.targetRadius };
    });
    const shooter = bodies.current.get(SHOOTER_KEY)?.translation() ?? null;
    actors.current?.update(delta, { active, walking, shooter, marbles, targets: ready ? livePositions() : [] });
  }

  return (
    <group>
      <Arena />

      {targets.map((marble) => (
        <TargetBody key={`${matchId}-${marble.id}`} marble={marble} register={register} />
      ))}
      {shot && phase === "rolling" && (
        <ShooterBody key={shot.id} shot={shot} spec={shot.player === 0 ? spec : botSpec} register={register} />
      )}

      <TurnActors ref={actors} looks={[playerLook, mode === "versus" ? BOT_LOOK : null]} specs={[spec, botSpec]} />
    </group>
  );
}
