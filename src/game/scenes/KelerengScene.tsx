"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { LEVELS } from "@/config/adventure";
import { PHYSICS } from "@/config/arena";
import { BOT_LOOK } from "@/config/character";
import { getShooter, GOLD_LOOK, TARGET_LOOKS, type ShooterSpec } from "@/config/marbles";
import { getOpponent } from "@/config/opponents";
import { controls, resetAim, resetControls } from "@/game/controls/controlState";
import { updateLocalInput, WALK_SPEED } from "@/game/controls/localInput";
import { canHumanShoot, usePointerAim } from "@/game/controls/usePointerAim";
import { MarbleMesh } from "@/game/marble/MarbleBody";
import type { MatchState, PlayerIndex } from "@/game/marble/rules";
import { angleDelta, TurnActors, type TurnActorsHandle } from "@/game/marble/TurnActors";
import { playBedug, playClack, playFanfare, playFlick, playScore } from "@/lib/audio";
import { planShot } from "@/shared/kelereng/ai";
import { rivalContext, rivalOf, settle, stageOf } from "@/shared/kelereng/match";
import { initPhysics, ShotSimulation } from "@/shared/kelereng/simulation";
import type { AimInput } from "@/shared/protocol";
import { clampAim, quantizeAim, shotFromAim } from "@/shared/shot";
import { MATCH_CLOCK_MS, useGame } from "@/store/game";
import { useSettings } from "@/store/settings";
import { roll } from "./roll";

/** Milliseconds per frame the computer may spend imagining shots. */
const THINK_BUDGET = 9;

interface Spot {
  angle: number;
  radius: number;
}

interface Bot {
  thinking: Generator<void, AimInput, void> | null;
  plan: AimInput | null;
  wait: number;
}

const damp = THREE.MathUtils.damp;
const idleBot = (): Bot => ({ thinking: null, plan: null, wait: 0 });

/** Offline Kelereng: practice, champions and adventure, all on the shared simulation. */
export default function KelerengScene() {
  usePointerAim();

  const targets = useGame((s) => s.match.targets);
  const setup = useGame((s) => s.setup);
  const seed = useGame((s) => s.seed);
  const mode = useGame((s) => s.match.mode);
  const playerLook = useSettings((s) => s.look);
  // Fixed for the whole match, so a settings change cannot swap marbles mid-game.
  const [playerShooter] = useState(() => useSettings.getState().shooter);

  const stage = stageOf(setup);
  const spec = getShooter(playerShooter);
  const rival = useMemo(() => rivalOf(setup, playerShooter), [setup, playerShooter]);
  const rivalSpec = rival?.shooter ?? spec;
  const opponent = setup.kind === "tantangan" ? getOpponent(setup.opponent) : null;

  const actors = useRef<TurnActorsHandle>(null);
  const meshes = useRef(new Map<number, THREE.Group>());
  const shooterMesh = useRef<THREE.Group>(null);
  const [shooting, setShooting] = useState<ShooterSpec>(spec);
  const simulation = useRef<ShotSimulation | null>(null);
  const accumulator = useRef(0);
  const ready = useRef(false);
  const turn = useRef<PlayerIndex>(0);
  const spots = useRef<Spot[]>([]);
  const bot = useRef<Bot>(idleBot());
  const celebrated = useRef(false);
  const magrib = useRef(false);
  const skipWait = useRef(0);

  useEffect(() => {
    let active = true;
    void initPhysics().then(() => {
      if (active) ready.current = true;
    });
    resetControls(stage);
    controls.clockMs = mode === "versus" ? MATCH_CLOCK_MS : 0;
    spots.current = [
      { angle: 0, radius: stage.standMin + 0.6 },
      { angle: 2.1, radius: stage.standMax - 0.4 },
    ];
    return () => {
      active = false;
      ready.current = false;
      simulation.current?.dispose();
      simulation.current = null;
      resetControls();
    };
  }, [stage, mode]);

  function fire(aim: AimInput, player: PlayerIndex, shooter: ShooterSpec) {
    const { match } = useGame.getState();
    const clean = quantizeAim(clampAim(aim, stage));
    simulation.current = new ShotSimulation(match.targets, shooter, shotFromAim(clean, stage), stage);
    accumulator.current = 0;
    setShooting(shooter);
    playFlick(clean.power);
    useGame.getState().shotFired(player === 0 ? clean : undefined);
  }

  function runBot(delta: number, match: MatchState) {
    if (!rival) return false;
    const state = bot.current;
    if (!state.plan) {
      state.thinking ??= planShot(rivalContext(match, stage, rival, seed));
      const started = performance.now();
      let step = state.thinking.next();
      while (!step.done && performance.now() - started < THINK_BUDGET) step = state.thinking.next();
      if (!step.done) return false;
      state.plan = step.value;
      state.thinking = null;
    }
    const plan = state.plan;

    const gap = angleDelta(controls.standAngle, plan.angle);
    const radiusGap = plan.radius - controls.standRadius;
    if (Math.abs(gap) > 0.02 || Math.abs(radiusGap) > 0.03) {
      const step = (WALK_SPEED * 1.5 * delta) / controls.standRadius;
      controls.standAngle += THREE.MathUtils.clamp(gap, -step, step);
      controls.standRadius += THREE.MathUtils.clamp(radiusGap, -WALK_SPEED * delta, WALK_SPEED * delta);
      return true;
    }

    state.wait += delta;
    controls.aimOffset = damp(controls.aimOffset, plan.offset, 6, delta);
    if (state.wait > 0.5) controls.power = Math.min(plan.power, ((state.wait - 0.5) / 0.8) * plan.power);
    if (state.wait > 1.5) {
      controls.aimOffset = plan.offset;
      controls.power = plan.power;
      fire(plan, 1, rival.shooter);
      state.plan = null;
    }
    return false;
  }

  function updateRoll(delta: number) {
    const sim = simulation.current;
    if (!sim || delta === 0) return;
    accumulator.current += delta;
    let clack = 0;
    let scored = false;
    while (accumulator.current >= PHYSICS.timeStep && !sim.done) {
      accumulator.current -= PHYSICS.timeStep;
      const events = sim.step();
      for (const strength of events.clacks) clack = Math.max(clack, strength);
      scored ||= events.knocked > 0;
    }
    if (clack > 0) playClack(clack);
    if (scored) playScore();
    if (!sim.done) return;
    const result = settle(useGame.getState().match, sim);
    sim.dispose();
    simulation.current = null;
    resetAim();
    useGame.getState().finishShot(result);
  }

  /** Time of day: the sun sets as the match or the journey goes on. */
  function updateDusk(match: MatchState) {
    let dusk = 0;
    if (setup.kind === "petualangan") dusk = LEVELS[setup.level].dusk;
    else if (match.mode === "versus") {
      const shots = match.players.reduce((sum, p) => sum + p.shotsLeft, 0);
      const used = 1 - shots / Math.max(1, match.players.length * (setup.kind === "tantangan" ? 8 : 8));
      dusk = Math.max(used, 1 - controls.clockMs / MATCH_CLOCK_MS);
    }
    controls.dusk = dusk;
    if (dusk > 0.75 && !magrib.current && setup.kind !== "petualangan") {
      magrib.current = true;
      playBedug();
    }
  }

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const game = useGame.getState();
    const { match, paused, helpOpen } = game;
    const frozen = paused || helpOpen;

    // Hand the controls over when the turn changes.
    if (game.phase === "aim" && match.turn !== turn.current) {
      spots.current[turn.current] = { angle: controls.standAngle, radius: controls.standRadius };
      turn.current = match.turn;
      const next = spots.current[match.turn];
      controls.standAngle = next.angle;
      controls.standRadius = Math.min(next.radius, controls.standMax);
      resetAim();
      bot.current = idleBot();
    }

    const active = turn.current;
    let walking = false;

    if (ready.current && !frozen && game.phase === "aim" && match.turn === active) {
      if (match.mode === "versus" && active === 1) {
        walking = runBot(delta, match);
      } else {
        walking = updateLocalInput(delta);
        if (match.mode === "versus") controls.clockMs = Math.max(0, controls.clockMs - rawDelta * 1000);
        if (match.mode === "versus" && controls.clockMs <= 0) {
          // Out of time: the turn is forfeited, after a moment to read why.
          resetAim();
          skipWait.current += delta;
          if (skipWait.current > 1.4) {
            skipWait.current = 0;
            game.timeOut();
          }
        } else if (controls.fireRequested && canHumanShoot()) {
          controls.fireRequested = false;
          fire(
            { angle: controls.standAngle, radius: controls.standRadius, offset: controls.aimOffset, power: controls.power },
            0,
            spec,
          );
        }
      }
    }

    updateRoll(frozen ? 0 : delta);
    updateDusk(useGame.getState().match);

    // Marbles: from the simulation while rolling, otherwise where they came to rest.
    const sim = simulation.current;
    const marbles: { x: number; z: number; radius: number }[] = [];
    for (const target of useGame.getState().match.targets) {
      const group = meshes.current.get(target.id);
      if (!group) continue;
      const p = sim?.targets.get(target.id)?.body.translation();
      const x = p?.x ?? target.x;
      const z = p?.z ?? target.z;
      roll(group, x, p?.y ?? PHYSICS.targetRadius, z, PHYSICS.targetRadius);
      marbles.push({ x, z, radius: PHYSICS.targetRadius });
    }

    let shooter: { x: number; z: number } | null = null;
    const ball = shooterMesh.current;
    if (ball) {
      ball.visible = Boolean(sim);
      if (sim) {
        const p = sim.shooter.body.translation();
        roll(ball, p.x, p.y, p.z, sim.shooter.radius);
        shooter = { x: p.x, z: p.z };
        marbles.push({ x: p.x, z: p.z, radius: sim.shooter.radius });
      }
    }

    const aiming = useGame.getState().phase === "aim";
    actors.current?.update(delta, {
      active,
      walking,
      shooter,
      marbles,
      targets: aiming ? useGame.getState().match.targets : [],
    });

    if (game.phase === "over" && !celebrated.current) {
      celebrated.current = true;
      playFanfare();
    } else if (game.phase !== "over") celebrated.current = false;
  });

  return (
    <group>
      {targets.map((marble) => {
        const gold = marble.points > 1;
        return (
          <group
            key={marble.id}
            position={[marble.x, PHYSICS.targetRadius, marble.z]}
            ref={(group) => {
              if (!group) return;
              meshes.current.set(marble.id, group);
              return () => void meshes.current.delete(marble.id);
            }}
          >
            <MarbleMesh
              look={gold ? GOLD_LOOK : TARGET_LOOKS[marble.id % TARGET_LOOKS.length]}
              radius={PHYSICS.targetRadius}
              metal={gold}
            />
          </group>
        );
      })}
      <group ref={shooterMesh} visible={false}>
        <MarbleMesh look={shooting.look} radius={shooting.radius} />
      </group>
      <TurnActors
        ref={actors}
        looks={[playerLook, mode === "versus" ? (opponent?.look ?? BOT_LOOK) : null]}
        specs={[spec, rivalSpec]}
        heights={[1, opponent?.height ?? 1]}
      />
    </group>
  );
}
