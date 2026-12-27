import assert from "node:assert/strict";
import { test } from "node:test";
import { FLIGHT, fly, leap, type Flyer, type Stick } from "../src/shared/kampung/flight";
import { HOUSES } from "../src/shared/kampung/places";
import { SPAWN } from "../src/shared/kampung/missions";
import { groundY } from "../src/shared/kampung/terrain";
import { topAt } from "../src/shared/kampung/tops";
import { move, resolve, surfaceAt } from "../src/shared/kampung/world";

const DT = 1 / 60;
const still: Stick = { side: 0, ahead: 0, glide: false, yaw: 0 };
const at = (x: number, z: number, heading = 0, speed = 0): Flyer => ({ x, z, y: surfaceAt(x, z, -Infinity), vy: 0, speed, heading, airborne: false, power: false, gliding: false, roll: 0 });

/** Flies until the feet touch. `stick` may change with the time. */
function flight(start: Flyer, stick: (f: Flyer, t: number) => Stick) {
  let f = start;
  let high = 0;
  for (let t = 0; t < 40; t += DT) {
    const next = fly(f, stick(f, t), DT);
    f = next.flyer;
    assert.ok(f.y >= surfaceAt(f.x, f.z, f.y) - 1e-6, `under the surface at ${f.x}, ${f.z}`);
    high = Math.max(high, f.y - start.y);
    if (next.landed !== null) return { f, high, time: t, impact: next.landed };
  }
  throw new Error("never came down");
}

test("a tap stays an ordinary hop; holding leaps far above the roofs", () => {
  const hop = flight(leap(at(...SPAWN), 0.05), () => still);
  assert.ok(hop.high > 0.7 && hop.high < 1.2, `hop ${hop.high}`);
  const low = flight(leap(at(...SPAWN), FLIGHT.tap), () => still);
  const full = flight(leap(at(...SPAWN), 2), () => still);
  assert.ok(low.high > 7 && low.high < 10, `short charge ${low.high}`);
  assert.ok(full.high > 19 && full.high < 24, `full charge ${full.high}`);
  assert.ok(full.impact > FLIGHT.hard, "a full leap lands hard");
});

test("gliding covers far more ground than falling, and lands softly", () => {
  const forward = (glide: boolean) => () => ({ ...still, glide, ahead: 0 });
  const start = () => leap(at(...SPAWN, 0, 8), 2);
  const fall = flight(start(), forward(false));
  const glide = flight(start(), forward(true));
  const gone = (f: Flyer) => Math.hypot(f.x - SPAWN[0], f.z - SPAWN[1]);
  assert.ok(gone(glide.f) > 80, `glided ${gone(glide.f)}`);
  assert.ok(gone(glide.f) > gone(fall.f) * 2, `glide ${gone(glide.f)} fall ${gone(fall.f)}`);
  assert.ok(glide.time > fall.time * 2);
  assert.ok(glide.impact < FLIGHT.hard, `impact ${glide.impact}`);
});

test("a wall still stops someone low, and is passed over by someone high", () => {
  const rect = HOUSES[0];
  const [x, z] = rect;
  const roof = topAt(rect, x, z);
  const ground = groundY(x, z);
  assert.ok(roof > ground + 2);
  const [lowX, lowZ] = resolve(x, z, 0.35, ground);
  assert.ok(Math.hypot(lowX - x, lowZ - z) > 0.3, "pushed out on the ground");
  assert.deepEqual(resolve(x, z, 0.35, roof + 1), [x, z]);
  assert.equal(surfaceAt(x, z, roof + 1), roof);
  assert.equal(surfaceAt(x, z, ground), groundY(x, z));
});

test("coming down on a house leaves the feet on its roof, free to walk there", () => {
  const rect = HOUSES[0];
  const [x, z] = rect;
  const roof = topAt(rect, x, z);
  const start: Flyer = { ...at(x, z), y: roof + 6, airborne: true, power: true };
  const down = flight(start, () => still);
  assert.ok(Math.abs(down.f.y - roof) < 0.01);
  const [nx, nz] = move([x, z], [x + 0.2, z + 0.2], 0.35, down.f.y);
  assert.ok(Math.hypot(nx - x, nz - z) > 0.2, "not pushed off");
});

test("a flight at top speed never ends inside a house", () => {
  for (let i = 0; i < 12; i++) {
    const heading = (i / 12) * Math.PI * 2;
    const end = flight(leap(at(...SPAWN, heading, 8), 0.5), () => ({ side: 0, ahead: 1, glide: true, yaw: heading }));
    const [x, z] = resolve(end.f.x, end.f.z, 0.3, end.f.y);
    assert.ok(Math.hypot(x - end.f.x, z - end.f.z) < 0.4, `stuck at ${end.f.x}, ${end.f.z}`);
  }
});
