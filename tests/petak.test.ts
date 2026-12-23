import assert from "node:assert/strict";
import { test } from "node:test";
import { PETAK_RULES, PetakRound } from "../src/shared/petak/game";
import { isSolid, OBSTACLES, PETAK_MAP } from "../src/shared/petak/map";
import { hasLineOfSight, stepMovement } from "../src/shared/petak/movement";
import { shotFromAim } from "../src/shared/shot";

const seeking = (seats = [0, 1, 2]) => {
  const round = new PetakRound(seats, 0, new Map(), { hideMs: 100, seekMs: 10_000 });
  round.step(100);
  return round;
};

test("walls stop movement and the map edge holds", () => {
  let p = { x: -11, z: -5 };
  for (let i = 0; i < 100; i++) p = stepMovement(p, { x: 0, z: -1 }, 4.6, 0.05);
  assert.ok(p.z >= -11 + 4.5 / 2 + PETAK_MAP.playerRadius - 0.01, `stopped at ${p.z}`);
  for (let i = 0; i < 200; i++) p = stepMovement(p, { x: 1, z: 0 }, 4.6, 0.05);
  assert.ok(p.x <= PETAK_MAP.half);
});

test("houses block sight, open ground does not", () => {
  assert.equal(hasLineOfSight({ x: -11, z: -5 }, { x: -11, z: -16 }), false);
  assert.equal(hasLineOfSight({ x: 0, z: 0 }, { x: 0, z: 4 }), true);
});

test("nobody spawns inside a solid obstacle", () => {
  const round = new PetakRound([0, 1, 2, 3, 4, 5, 6, 7], 0);
  for (const actor of round.actors.values()) {
    const settled = stepMovement(actor, { x: 0, z: 0 }, 1, 0.01);
    assert.ok(Math.hypot(settled.x - actor.x, settled.z - actor.z) < 1e-6);
  }
  assert.ok(OBSTACLES.filter(isSolid).length > 10);
});

test("the seeker cannot move or see hiders while counting", () => {
  const round = new PetakRound([0, 1], 0, new Map(), { hideMs: 1000, seekMs: 1000 });
  round.setInput(0, { x: 1, z: 0 });
  round.step(100);
  assert.equal(round.actors.get(0)!.x, 0);
  assert.deepEqual(round.visibleTo(0).map((p) => p.seat), [0]);
});

test("Ketemu! needs range, facing and sight", () => {
  const round = seeking();
  const seeker = round.actors.get(0)!;
  Object.assign(seeker, { x: 0, z: 0, heading: 0 });
  Object.assign(round.actors.get(1)!, { x: 0, z: 3 });
  Object.assign(round.actors.get(2)!, { x: 0, z: -3 }); // behind
  assert.deepEqual(round.tag(0), [{ type: "found", seat: 1 }]);
  assert.equal(seeker.score, PETAK_RULES.points.find);
  assert.deepEqual(round.tag(0), [], "cooldown");
});

test("touching the base saves a hider, surviving the clock scores too", () => {
  const round = seeking();
  const runner = round.actors.get(1)!;
  Object.assign(runner, { x: 0, z: 1.6 });
  round.setInput(1, { x: 0, z: -1 });
  const events = round.step(150);
  assert.equal(events[0].type, "safe");
  assert.equal(runner.score, PETAK_RULES.points.safe);

  round.step(20_000);
  assert.equal(round.phase, "over");
  assert.equal(round.actors.get(2)!.score, PETAK_RULES.points.survive);
});

test("the round ends if the seeker leaves", () => {
  const round = seeking();
  round.remove(0);
  assert.equal(round.phase, "over");
});

test("a client cannot shoot from inside the circle or above full power", () => {
  const shot = shotFromAim({ angle: 0, radius: 0, offset: 9, power: 7 });
  assert.equal(shot.power, 1);
  assert.ok(Math.hypot(shot.originX, shot.originZ) > 3);
});

test("while seeking, a hider behind a house or out of range is not sent to the seeker", () => {
  const round = seeking();
  Object.assign(round.actors.get(0)!, { x: -11, z: -5 });
  Object.assign(round.actors.get(1)!, { x: -11, z: -16 }); // behind the house
  Object.assign(round.actors.get(2)!, { x: 11, z: 17 }); // too far
  assert.deepEqual(round.visibleTo(0).map((p) => p.seat), [0]);
  Object.assign(round.actors.get(1)!, { x: -11, z: -2 });
  assert.deepEqual(round.visibleTo(0).map((p) => p.seat), [0, 1]);
});
