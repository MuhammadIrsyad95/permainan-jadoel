import assert from "node:assert/strict";
import { test } from "node:test";
import { BRIDGE, BUILDINGS, LANDMARKS, ROADS } from "../src/config/guguak";
import {
  BIKE_HOME,
  CAUGHT_AT,
  choose,
  DOG_HOME,
  MAIN,
  MISSION_IDS,
  MISSIONS,
  NEW_PROGRESS,
  NPCS,
  offers,
  restore,
  SAFE,
  scored,
  SECRETS,
  SPAWN,
  stepOf,
  talk,
  tick,
  type MissionId,
  type Progress,
} from "../src/shared/kampung/missions";
import { PLACES } from "../src/shared/kampung/places";
import { guide, route } from "../src/shared/kampung/route";
import { deckY, groundY, type Point } from "../src/shared/kampung/terrain";
import { BOUNDS, inBounds, insideSolid, KELOK_WALLS, move, PONDS, resolve, roadDistance, SAWAH, walkable, zoneOf } from "../src/shared/kampung/world";

/** Everywhere the player can get to on foot, on a 1.5 m lattice. */
const STEP = 1.5;
const reached = (() => {
  const start = [Math.round(SPAWN[0] / STEP), Math.round(SPAWN[1] / STEP)];
  const seen = new Set([start.join()]);
  const queue = [start];
  while (queue.length) {
    const [i, j] = queue.pop()!;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const [x, z] = [(i + a) * STEP, (j + b) * STEP];
      const k = `${i + a},${j + b}`;
      if (seen.has(k) || !inBounds(x, z) || insideSolid(x, z, 0.3) || !walkable(x, z)) continue;
      seen.add(k);
      queue.push([i + a, j + b]);
    }
  }
  return seen;
})();
const reachable = ([x, z]: Point, slack = 2) => {
  for (let a = -slack; a <= slack; a++) for (let b = -slack; b <= slack; b++) if (reached.has(`${Math.round(x / STEP) + a},${Math.round(z / STEP) + b}`)) return true;
  return false;
};

test("the map puts the landmarks where the survey found them", () => {
  const at = (r: readonly number[], x: number, z: number) => Math.hypot(r[0] - x, r[1] - z) < 20;
  assert.ok(at(LANDMARKS.masjid, 0, 0));
  assert.ok(at(LANDMARKS.lapau, 399, 122));
  assert.ok(at(LANDMARKS.toko, -129, -235));
  assert.ok(BUILDINGS.length > 700);
  assert.ok(PLACES.every((p) => ["verified", "approximate", "unverified"].includes(p.status)));
});

test("every villager, thing to pick up, goal and secret can be walked to", () => {
  const missed: string[] = [];
  const need = (label: string, at: Point, slack?: number) => reachable(at, slack) || missed.push(`${label} ${at.map(Math.round)}`);
  for (const [id, n] of Object.entries(NPCS)) need(id, n.at);
  for (const at of [DOG_HOME, SAFE.at, SPAWN, BIKE_HOME]) need("spot", at);
  for (const s of SECRETS) need(s.id, s.at, 4);
  for (const id of MISSION_IDS) {
    for (const step of MISSIONS[id].steps) {
      if (step.kind === "reach") need(id, step.at, 4);
      if (step.kind === "collect") for (const item of step.items) need(id, item, 1);
    }
  }
  assert.deepEqual(missed, []);
});

test("walls push back and the village has edges", () => {
  const [x, z] = [LANDMARKS.masjid[0], LANDMARKS.masjid[1]];
  const out = resolve(x, z, 0.35);
  assert.ok(Math.hypot(out[0] - x, out[1] - z) > 3);
  assert.deepEqual(resolve(9999, 9999, 0.35), [BOUNDS.maxX, BOUNDS.maxZ]);
});

test("squares load by distance and do not flicker at the edge", () => {
  assert.equal(zoneOf("0,0", 30, 30), "near");
  assert.equal(zoneOf("0,0", 200, 30), "mid");
  assert.equal(zoneOf("0,0", 400, 30), "far");
  assert.equal(zoneOf("0,0", 137, 30, "near"), "near");
  assert.equal(zoneOf("0,0", 137, 30, "far"), "mid");
});

test("the gorge drops away west, and the bridge is the way across the river", () => {
  assert.ok(Math.abs(groundY(0, 0)) < 1);
  assert.ok(groundY(-250, 0) < -40);
  assert.ok(!walkable(-250, 0));
  const [a, b] = BRIDGE;
  for (let t = 0; t <= 1; t += 0.05) {
    const [x, z] = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    assert.ok(deckY(x, z) !== null && walkable(x, z));
  }
  // High above the water in the middle, and nothing to stand on beside it.
  const [mx, mz] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  assert.ok(groundY(mx, mz) > groundY(mx + 8, mz + 8) + 20);
  assert.ok(!walkable(mx + 8, mz + 8));
  assert.ok(reachable([b[0], b[1]], 4), "far end");
});

test("roads can be walked, and a cliff stops a step", () => {
  const blocked: string[] = [];
  for (const [, points] of ROADS) {
    for (let i = 1; i < points.length; i++) {
      const [[ax, az], [bx, bz]] = [points[i - 1], points[i]];
      const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 3);
      for (let k = 0; k < n; k++) {
        const [x, z] = [ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n];
        // Jalan Anwar Agus runs on west of the bridge, out of the mapped play area.
        if (inBounds(x, z) && x > -60 && !walkable(x, z)) blocked.push(`${x.toFixed(0)},${z.toFixed(0)}`);
      }
    }
  }
  assert.deepEqual(blocked, []);
  assert.ok(SAWAH.every((p) => p.x > 320) && PONDS.length >= 2 && KELOK_WALLS.length > 100);
  let at: Point = [-100, 0];
  for (let i = 0; i < 400; i++) at = move(at, [at[0] - 0.5, at[1]], 0.35);
  assert.ok(groundY(at[0], at[1]) > -10);
});

test("directions follow the roads to far places", () => {
  for (const to of [NPCS.penjual.at, NPCS.ujang.at, [BRIDGE[1][0], BRIDGE[1][1]] as Point, PLACES.find((p) => p.id === "tabek")!.at]) {
    const path = route(SPAWN, to);
    assert.ok(path.length > 4, `no way to ${to}`);
    const { left, next } = guide(path, SPAWN);
    assert.ok(left >= Math.hypot(to[0] - SPAWN[0], to[1] - SPAWN[1]) - 8);
    assert.ok(roadDistance(next[0], next[1]).d < 3);
  }
});

/** Plays one errand to the end using only what the game itself would do. */
function play(p: Progress, id: MissionId): Progress {
  const accept = talk(p, MISSIONS[id].giver).options.find((o) => o.action === `accept:${id}`);
  assert.ok(accept, `${id} not offered`);
  p = choose(p, accept.action).progress;
  for (let guard = 0; p.active && guard < 20; guard++) {
    const step = stepOf(p)!;
    if (step.kind === "talk") p = choose(p, talk(p, step.npc).options[0].action).progress;
    else if (step.kind === "buy") p = choose(p, talk(p, "penjual").options[0].action).progress;
    else if (step.kind === "goal") p = scored(p).progress;
    else if (step.kind === "reach") p = tick(p, step.at, Boolean(step.ride), DOG_HOME).progress;
    else if (step.kind === "collect") for (const item of step.items) p = tick(p, item, false, DOG_HOME).progress;
    else {
      p = tick(p, [DOG_HOME[0] + 5, DOG_HOME[1]], false, DOG_HOME).progress;
      p = tick(p, SAFE.at, false, DOG_HOME).progress;
    }
  }
  assert.equal(p.active, null, `${id} did not finish`);
  assert.ok(p.done.includes(id));
  return p;
}

test("the eight main errands open one after another and all finish", () => {
  assert.equal(MAIN.length, 8);
  assert.ok(!offers(NEW_PROGRESS, "datuak").includes("rambuti"));
  let p = NEW_PROGRESS;
  for (const id of MAIN) p = play(p, id);
  assert.ok(p.coins >= MAIN.reduce((sum, id) => sum + MISSIONS[id].reward, 0));
});

test("every side errand finishes and pays, more than once", () => {
  let p: Progress = { ...NEW_PROGRESS, found: SECRETS.map((s) => s.id) };
  for (const id of MISSION_IDS.filter((m) => !MAIN.includes(m))) {
    const before = p.coins;
    p = play(p, id);
    assert.equal(p.coins, before + MISSIONS[id].reward, id);
    p = play(p, id);
  }
});

test("the dog catches the slow, and a bicycle step counts only when riding", () => {
  const all = { ...NEW_PROGRESS, found: SECRETS.map((s) => s.id) };
  let p = choose(all, "accept:anjing").progress;
  const far: Point = [DOG_HOME[0] + 40, DOG_HOME[1]];
  assert.ok(!tick(p, far, false, DOG_HOME).progress.active?.chasing);
  p = tick(p, [DOG_HOME[0] + 10, DOG_HOME[1]], false, DOG_HOME).progress;
  const caught = tick(p, far, false, [far[0] + CAUGHT_AT / 2, far[1]]);
  assert.ok(caught.caught && !caught.progress.active?.chasing);
  const ride = choose(all, "accept:sepeda").progress;
  const step = stepOf(ride)!;
  assert.ok(step.kind === "reach");
  assert.equal(tick(ride, step.at, false, DOG_HOME).progress.active?.step, 0);
  assert.equal(tick(ride, step.at, true, DOG_HOME).progress.active?.step, 1);
});

test("shopping spends coins, and old or broken saves are accepted", () => {
  let p: Progress = { ...NEW_PROGRESS, coins: 30 };
  p = choose(p, "buy:godok").progress;
  assert.deepEqual([p.coins, p.bag.godok], [27, 1]);
  p = choose(p, "eat:godok").progress;
  assert.equal(p.bag.godok, 0);
  p = choose(p, "ware:topi").progress;
  assert.deepEqual([p.coins, p.worn.hat], [7, "topi"]);
  assert.equal(choose(p, "ware:destar").progress.coins, 7);
  assert.equal(choose(p, "ware:topi").progress.worn.hat, undefined);
  // The first version saved { coins, done: ["jajan"], active, snacks }.
  const old = restore({ coins: 25, done: ["jajan", "antar"], active: { id: "jajan", step: 0 }, snacks: 2 });
  assert.deepEqual([old.coins, old.done, old.active, old.found], [25, ["antar"], null, []]);
  assert.deepEqual(restore(null), NEW_PROGRESS);
});
