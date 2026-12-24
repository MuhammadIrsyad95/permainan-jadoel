import assert from "node:assert/strict";
import { test } from "node:test";
import { CALM, cool, COOLING, MOVES, offend, PEACE, press, reaches, step, type Button, type Fighter, type Move } from "../src/shared/kampung/combat";
import { drive, VEHICLES } from "../src/shared/kampung/vehicles";

/** Presses one button after another, waiting out each blow; returns the blows that landed. */
function fight(buttons: Button[], early = false) {
  let f: Fighter = CALM;
  const landed: Move[] = [];
  const run = (seconds: number) => {
    for (let t = 0; t < seconds; t += 0.02) {
      const next = step(f, 0.02);
      f = next.fighter;
      if (next.struck) landed.push(next.struck);
    }
  };
  for (const b of buttons) {
    f = press(f, b);
    run(early ? 0.1 : (f.move ? MOVES[f.move].time : 0) + 0.04);
  }
  run(1.5);
  return { landed, f };
}

test("punches alternate and punch, punch, kick ends in a spin", () => {
  assert.deepEqual(fight(["pukul", "pukul"]).landed, ["pukul", "pukul2"]);
  assert.deepEqual(fight(["pukul", "pukul", "tendang"]).landed, ["pukul", "pukul2", "putar"]);
  assert.deepEqual(fight(["tendang"]).landed, ["tendang"]);
});

test("each blow lands once, mashing only queues one, and the finisher needs a rest", () => {
  assert.deepEqual(fight(["pukul", "pukul", "pukul"], true).landed.length, 2);
  const spun = fight(["pukul", "pukul", "tendang"]);
  assert.equal(spun.f.move, null);
  let f = CALM;
  for (const b of ["pukul", "pukul", "tendang"] as const) {
    f = press(f, b);
    while (f.move) f = step(f, 0.02).fighter;
  }
  assert.ok(f.cooldown > 0);
  assert.equal(press(f, "pukul").move, null);
});

test("a blow reaches what is in front and near, not what is behind", () => {
  assert.ok(reaches("pukul", [0, 0], 0, [0, 1.2]));
  assert.ok(!reaches("pukul", [0, 0], 0, [0, -1.2]));
  assert.ok(!reaches("pukul", [0, 0], 0, [0, 2]));
  assert.ok(reaches("putar", [0, 0], 0, [0, -1.2]));
});

test("trouble builds to three and cools a level at a time", () => {
  const worst = offend(offend(offend(offend(PEACE))));
  assert.equal(worst.level, 3);
  assert.equal(cool(worst, COOLING + 1).level, 2);
  assert.equal(cool(offend(PEACE), COOLING + 1).level, 0);
});

test("vehicles gather speed, brake, roll to a stop and cannot turn standing still", () => {
  for (const v of [VEHICLES.motor, VEHICLES.mobil]) {
    let s = { speed: 0, heading: 0 };
    const run = (gas: number, turn: number, seconds: number) => {
      for (let t = 0; t < seconds; t += 0.02) s = drive(v, s.speed, s.heading, gas, turn, 0.02);
    };
    run(0, 1, 1);
    assert.deepEqual(s, { speed: 0, heading: 0 });
    run(1, 0, 6);
    assert.ok(Math.abs(s.speed - v.top) < 0.3, `${v.name} top ${s.speed}`);
    run(1, 1, 0.5);
    assert.ok(s.heading < 0, "steering right turns clockwise seen from above");
    run(-1, 0, 3);
    assert.ok(s.speed < 0 && s.speed >= -v.back - 0.01);
    run(0, 0, 3);
    assert.equal(s.speed, 0);
  }
});
