import assert from "node:assert/strict";
import { before, test } from "node:test";
import { LEVELS } from "../src/config/adventure";
import { ARENA } from "../src/config/arena";
import { getShooter } from "../src/config/marbles";
import { OPPONENTS } from "../src/config/opponents";
import { insideShape, stageTargets, STAGES } from "../src/config/stages";
import { createMatch, resolveTurn } from "../src/game/marble/rules";
import { planShotNow } from "../src/shared/kelereng/ai";
import { newMatch, playShot, rivalContext, rivalOf, stageOf, type GameSetup } from "../src/shared/kelereng/match";
import { initPhysics, ShotSimulation } from "../src/shared/kelereng/simulation";
import { mulberry32 } from "../src/shared/rng";
import { clampAim, shotFromAim } from "../src/shared/shot";

before(() => initPhysics());

test("no obstacle sits where a shooter marble can start", () => {
  for (const stage of Object.values(STAGES)) {
    const inner = stage.standMin - ARENA.handReach;
    for (const item of stage.obstacles) {
      const size = item.kind === "log" ? item.halfX : item.r;
      const r = Math.hypot(item.x, item.z);
      assert.ok(r + size < inner - 0.2 || r - size > stage.standMax + 0.1, `${stage.id}: ${item.kind} at ${item.x},${item.z}`);
    }
  }
});

test("every marble starts inside its field and every goal is reachable", () => {
  for (const stage of Object.values(STAGES)) {
    const targets = stageTargets(stage.id, mulberry32(3));
    assert.ok(targets.every((t) => insideShape(stage.shape, t.x, t.z)), stage.id);
  }
  for (const level of LEVELS) {
    const total = stageTargets(level.stage, mulberry32(3)).reduce((sum, t) => sum + t.points, 0);
    assert.ok(level.goal < total, `${level.stage}: goal ${level.goal} of ${total}`);
  }
});

test("the five levels are five different fields", () => {
  const signatures = LEVELS.map(({ stage }) => {
    const s = STAGES[stage];
    return JSON.stringify([s.shape, s.deceleration, s.slope, s.obstacles, s.zones]);
  });
  assert.equal(new Set(signatures).size, LEVELS.length);
});

test("the same shot gives exactly the same result", () => {
  const run = () => {
    const stage = STAGES.lapau;
    const sim = new ShotSimulation(
      stageTargets("lapau", mulberry32(9)),
      getShooter("jumbo"),
      shotFromAim({ angle: 0.4, radius: 4.2, offset: 0.05, power: 0.9 }, stage),
      stage,
    );
    const outcome = sim.run();
    const positions = sim.restingTargets(stageTargets("lapau", mulberry32(9)));
    sim.dispose();
    return { outcome, positions };
  };
  assert.deepEqual(run(), run());
});

test("sand slows a marble and a slope pulls it sideways", () => {
  const travel = (stageId: "halaman" | "rambuti") => {
    const stage = STAGES[stageId];
    const sim = new ShotSimulation([], getShooter("bening"), { originX: -5, originZ: 4.5, heading: Math.PI / 2, power: 0.5 }, stage);
    sim.run();
    const p = sim.shooter.body.translation();
    sim.dispose();
    return p;
  };
  assert.ok(travel("rambuti").z > travel("halaman").z + 0.2);
});

test("an adventure ends on reaching the goal, and a penalty costs a shot", () => {
  const match = createMatch("solo", undefined, { shots: 5, goal: 4, insidePenalty: true });
  const stuck = resolveTurn(match, { knockedIds: [], shooterStayedInside: true });
  assert.equal(stuck.state.players[0].shotsLeft, 3);
  const won = resolveTurn(match, { knockedIds: [0, 1], shooterStayedInside: false });
  assert.equal(won.state.over, true);
});

test("champions get steadily better", () => {
  assert.equal(OPPONENTS.length, 10);
  assert.equal(OPPONENTS.at(-1)!.name, "Rudi Kaluang");
  for (let i = 1; i < OPPONENTS.length; i++) {
    const [a, b] = [OPPONENTS[i - 1].ai, OPPONENTS[i].ai];
    // Darian and Dalan play exactly like Da Ki Katuntang, who follows them.
    if (JSON.stringify(a) === JSON.stringify(b)) continue;
    assert.ok(b.aimError < a.aimError && b.powerError < a.powerError && b.lapse <= a.lapse && b.candidates > a.candidates);
  }
});

test("the computer only produces aims a player could produce, repeatably", () => {
  for (const opponent of [OPPONENTS[0], OPPONENTS[3]]) {
    const setup: GameSetup = { kind: "tantangan", opponent: opponent.id, impossible: false };
    const stage = stageOf(setup);
    const match = newMatch(setup, 5);
    const rival = rivalOf(setup, "bening")!;
    const aim = planShotNow(rivalContext(match, stage, rival, 5));
    const limited = clampAim(aim, stage);
    for (const key of ["radius", "offset", "power"] as const) assert.ok(Math.abs(limited[key] - aim[key]) < 1e-3, key);
    assert.deepEqual(aim, planShotNow(rivalContext(match, stage, rival, 5)));
    assert.ok(playShot(match, stage, rival.shooter, aim).state.shotsTaken === 1);
  }
});
