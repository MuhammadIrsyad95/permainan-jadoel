"use client";

import { useFrame } from "@react-three/fiber";
import { useBeforePhysicsStep, type RapierRigidBody } from "@react-three/rapier";
import { useCallback, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { ARENA, PHYSICS } from "@/config/arena";
import { BOT_LOOK } from "@/config/character";
import { getShooter, GOLD_LOOK, TARGET_LOOKS, type ShooterSpec } from "@/config/marbles";
import { Kid, type Motion } from "@/game/characters/Kid";
import { aimHeading, controls, resetAim, resetControls } from "@/game/controls/controlState";
import { canHumanShoot, usePointerAim } from "@/game/controls/usePointerAim";
import { AimGuide, emptyAim, type AimData } from "@/game/marble/AimGuide";
import { planBotShot, type BotPlan } from "@/game/marble/bot";
import { MarbleBody, MarbleMesh, useContactShadow } from "@/game/marble/MarbleBody";
import type { PlayerIndex, ShotCommand, TargetMarble } from "@/game/marble/rules";
import { Arena } from "@/game/physics/Arena";
import { playFanfare, playFlick, playScore } from "@/lib/audio";
import { useGame } from "@/store/game";
import { useSettings } from "@/store/settings";

const SHOOTER_KEY = -1;
const WALK_SPEED = 2.6;
const CHARGE_RATE = 0.9;
const KID_SIDE_STEP = 0.42;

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
const spotPosition = (spot: Spot): [number, number] => [Math.sin(spot.angle) * spot.radius, Math.cos(spot.angle) * spot.radius];
/** Shortest signed difference between two angles. */
const angleDelta = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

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

  const kids = [useRef<THREE.Group>(null), useRef<THREE.Group>(null)];
  const motions = [useRef<Motion>("idle"), useRef<Motion>("idle")];
  const hand = useRef<THREE.Group>(null);
  const aim = useRef<AimData>(emptyAim());
  const shadowTexture = useContactShadow();
  const shadows = useRef<THREE.InstancedMesh>(null);
  const dummy = useRef(new THREE.Object3D());
  const ringRef = useRef<THREE.Mesh>(null);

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
      if (body.isSleeping()) continue;
      const position = body.translation();
      const radius = id === SHOOTER_KEY ? (turn.current === 0 ? spec.radius : botSpec.radius) : PHYSICS.targetRadius;
      if (position.y > radius + 0.05) continue;
      const v = body.linvel();
      const speed = Math.hypot(v.x, v.z);
      if (speed < 0.001) continue;
      const next = Math.max(0, speed - PHYSICS.rollingDeceleration * PHYSICS.timeStep);
      const k = speed < 0.06 ? 0 : next / speed;
      body.setLinvel({ x: v.x * k, y: v.y, z: v.z * k }, true);
      body.setAngvel({ x: (v.z * k) / radius, y: 0, z: (-v.x * k) / radius }, true);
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
        walking = walk(delta);
        steer(delta);
        if (controls.charging) {
          controls.chargeTime += delta;
          // Ping-pong between 0 and 1.
          const phaseValue = (controls.chargeTime * CHARGE_RATE) % 2;
          controls.power = phaseValue <= 1 ? phaseValue : 2 - phaseValue;
        }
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
    const [x, z] = spotPosition({ angle: controls.standAngle, radius: controls.standRadius });
    const heading = aimHeading();
    return {
      originX: x + Math.sin(heading) * ARENA.handReach,
      originZ: z + Math.cos(heading) * ARENA.handReach,
      heading,
      power: controls.power,
    };
  }

  /** WASD / arrows / joystick: forward is towards the circle, sideways goes around it. */
  function walk(delta: number) {
    if (controls.charging || controls.dragging) return false;
    const { keys, joystick } = controls;
    const has = (...codes: string[]) => (codes.some((c) => keys.has(c)) ? 1 : 0);
    let side = joystick.x + has("KeyD") - has("KeyA");
    let forward = joystick.y + has("KeyW", "ArrowUp") - has("KeyS", "ArrowDown");
    const length = Math.hypot(side, forward);
    if (length < 0.15) return false;
    if (length > 1) {
      side /= length;
      forward /= length;
    }
    controls.standAngle += (side * WALK_SPEED * delta) / controls.standRadius;
    controls.standRadius = THREE.MathUtils.clamp(
      controls.standRadius - forward * WALK_SPEED * delta,
      ARENA.standMin,
      ARENA.standMax,
    );
    controls.aimOffset = damp(controls.aimOffset, 0, 6, delta);
    return true;
  }

  function steer(delta: number) {
    const { keys } = controls;
    const turnLeft = keys.has("KeyQ") || keys.has("ArrowLeft");
    const turnRight = keys.has("KeyE") || keys.has("ArrowRight");
    const direction = (turnLeft ? 1 : 0) - (turnRight ? 1 : 0);
    if (direction !== 0) {
      controls.aimOffset = THREE.MathUtils.clamp(
        controls.aimOffset + direction * delta * 0.8,
        -ARENA.maxAimOffset,
        ARENA.maxAimOffset,
      );
    }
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
    const { match, phase: current } = useGame.getState();
    const spot = { angle: controls.standAngle, radius: controls.standRadius };

    for (const i of [0, 1] as const) {
      const kid = kids[i].current;
      if (!kid) continue;
      const isActive = i === active;
      // The waiting player steps aside, out of the camera's way.
      const goal = isActive ? spot : { angle: spot.angle + (i === 1 ? 1.5 : -1.5), radius: 5.4 };
      const [gx, gz] = spotPosition(goal);
      let motion: Motion;
      if (isActive) {
        // Crouch beside the marble, not on top of it, so the camera can see the shot.
        const facing = spot.angle + Math.PI;
        kid.position.set(gx + Math.cos(facing) * KID_SIDE_STEP, 0, gz - Math.sin(facing) * KID_SIDE_STEP);
        motion = walking ? "walk" : "crouch";
      } else {
        const distance = Math.hypot(gx - kid.position.x, gz - kid.position.z);
        const step = Math.min(distance, WALK_SPEED * delta);
        if (distance > 0.01) {
          kid.position.x += ((gx - kid.position.x) / distance) * step;
          kid.position.z += ((gz - kid.position.z) / distance) * step;
        }
        motion = distance > 0.08 ? "walk" : "idle";
      }
      if (current === "over") {
        const best = Math.max(...match.players.map((p) => p.score));
        motion = match.players[i]?.score === best ? "cheer" : "idle";
      }
      motions[i].current = motion;

      let heading = Math.atan2(-kid.position.x, -kid.position.z);
      if (isActive && current === "aim") heading = aimHeading();
      if (isActive && walking) heading = kid.userData.walkHeading ?? heading;
      if (isActive && walking) {
        const dx = gx - (kid.userData.lastX ?? gx);
        const dz = gz - (kid.userData.lastZ ?? gz);
        if (Math.hypot(dx, dz) > 0.001) kid.userData.walkHeading = Math.atan2(dx, dz);
      }
      kid.userData.lastX = gx;
      kid.userData.lastZ = gz;
      kid.rotation.y += angleDelta(kid.rotation.y, heading) * Math.min(1, delta * 14);
    }

    // Marble held ready in front of the active player, plus the aim line.
    const ready = current === "aim" && match.turn === active;
    const heading = aimHeading();
    const [sx, sz] = spotPosition(spot);
    const ox = sx + Math.sin(heading) * ARENA.handReach;
    const oz = sz + Math.cos(heading) * ARENA.handReach;
    if (hand.current) {
      hand.current.visible = ready;
      hand.current.position.set(ox, activeSpec.radius, oz);
    }
    const power = controls.power;
    const speed = PHYSICS.minShotSpeed + power * (activeSpec.maxSpeed - PHYSICS.minShotSpeed);
    const charged = controls.charging || controls.dragging || power > 0;
    aim.current = {
      visible: ready && !walking,
      x: ox,
      z: oz,
      heading,
      radius: activeSpec.radius,
      length: charged ? (speed * speed) / (2 * PHYSICS.rollingDeceleration) : 2.2,
      targets: ready ? livePositions() : [],
    };

    // A pulsing ring marks the shooter marble so it is easy to find.
    const ring = ringRef.current;
    if (ring) {
      const body = bodies.current.get(SHOOTER_KEY)?.translation();
      ring.visible = ready || Boolean(body);
      ring.position.set(body?.x ?? ox, 0.03, body?.z ?? oz);
      ring.scale.setScalar(activeSpec.radius * (1.5 + Math.sin(performance.now() / 220) * 0.12));
    }

    const mesh = shadows.current;
    if (mesh) {
      let count = 0;
      const place = (x: number, z: number, radius: number) => {
        dummy.current.position.set(x + radius * 0.25, 0.022, z + radius * 0.15);
        dummy.current.rotation.set(-Math.PI / 2, 0, 0);
        dummy.current.scale.setScalar(radius * 3);
        dummy.current.updateMatrix();
        mesh.setMatrixAt(count++, dummy.current.matrix);
      };
      for (const [id, body] of bodies.current) {
        const p = body.translation();
        place(p.x, p.z, id === SHOOTER_KEY ? activeSpec.radius : PHYSICS.targetRadius);
      }
      if (ready) place(ox, oz, activeSpec.radius);
      mesh.count = count;
      mesh.instanceMatrix.needsUpdate = true;
    }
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

      <group ref={hand} visible={false}>
        <MarbleMesh look={spec.look} radius={spec.radius} />
      </group>

      <group ref={kids[0]} position={[0, 0, 4.3]}>
        <Kid look={playerLook} motion={motions[0]} />
      </group>
      {mode === "versus" && (
        <group ref={kids[1]} position={[4.8, 0, -2.7]}>
          <Kid look={BOT_LOOK} motion={motions[1]} />
        </group>
      )}

      <instancedMesh ref={shadows} args={[undefined, undefined, 16]} frustumCulled={false}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={shadowTexture} transparent depthWrite={false} />
      </instancedMesh>
      <mesh ref={ringRef} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[0.85, 1.05, 28]} />
        <meshBasicMaterial color="#fff176" transparent opacity={0.85} depthWrite={false} />
      </mesh>
      <AimGuide data={aim} />
    </group>
  );
}
