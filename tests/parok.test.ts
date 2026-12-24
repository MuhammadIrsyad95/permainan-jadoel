import assert from "node:assert/strict";
import { test } from "node:test";
import { PAROK } from "../src/config/parok";
import { mulberry32 } from "../src/shared/rng";
import { pullShot } from "../src/shared/parok/aim";
import { botThrow } from "../src/shared/parok/bot";
import { claimable, touchesBox, type Card } from "../src/shared/parok/cards";
import { createParokMatch, finishThrow, orderByDistance, parokWinners, thrower, throwOrigin, waitingSpot, totalCards, type ParokMatch } from "../src/shared/parok/match";
import { STEP, ThrowSim } from "../src/shared/parok/physics";

const card = (id: number, x: number, z: number, angle = 0): Card => ({ id, x, z, angle, y: 0.003, faceUp: true, design: 0 });
const ids = (cards: Card[]) => claimable(cards).map((c) => c.id);
/** From the right hand, leaning left against the drift. */
const ON_TARGET = Math.atan2(-PAROK.release.x, PAROK.throwDistance) - PAROK.curve / 2;
/** Centre distance at which an upright card just clears the side of the box. */
const clear = PAROK.box.halfX + PAROK.card.halfW;

test("a card wholly outside the line and free of the pile may be taken", () => {
  assert.deepEqual(ids([card(1, 0, 0), card(2, 1, 0)]), [2]);
});

test("a card with any part on the line stays, even with its centre well outside", () => {
  assert.deepEqual(ids([card(1, clear - 0.01, 0)]), []);
  assert.deepEqual(ids([card(1, clear + 0.02, 0)]), [1]);
  // Turned a quarter, the long side reaches back into the box.
  assert.deepEqual(ids([card(1, clear + 0.02, 0, Math.PI / 2)]), []);
  // Only one corner crosses the corner of the box.
  assert.equal(touchesBox(card(1, 0.29, 0.38, Math.PI / 4)), true);
  assert.deepEqual(ids([card(1, 0.29, 0.38, Math.PI / 4)]), []);
});

test("a card still touching the pile stays, directly or through other cards", () => {
  const pile = card(1, 0.1, 0);
  const near = card(2, clear + 0.03, 0);
  assert.equal(touchesBox(near), false);
  assert.deepEqual(ids([pile, near]), []);
  const link = card(3, clear + 0.26, 0);
  assert.deepEqual(ids([pile, near, link]), []);
  // Without the card that joined them, the far one is free.
  assert.deepEqual(ids([pile, link]), [3]);
  // Two loose cards lying on each other, clear of the pile, are both free.
  assert.deepEqual(ids([pile, card(4, 1.2, 0), card(5, 1.25, 0.05)]), [4, 5]);
});

test("each player stakes ten, and the first order is a draw by lot", () => {
  const match = createParokMatch(["Kamu", "A", "B", "C", "D"], "full", mulberry32(1));
  assert.equal(match.ground.length, 50);
  assert.ok(match.players.every((p) => p.cards === 90));
  assert.ok(match.ground.every(touchesBox));
  assert.equal(totalCards(match), 500);
  const firsts = new Set(Array.from({ length: 30 }, (_, s) => createParokMatch(["Kamu", "A", "B"], "full", mulberry32(s)).order[0]));
  assert.equal(firsts.size, 3);
});

test("the farthest kolok throws first and the nearest last", () => {
  const { players } = createParokMatch(["Kamu", "A", "B"], "full", mulberry32(2));
  const at = (z: number) => ({ x: 0, z, angle: 0 });
  players[0].kolok = at(0.5);
  players[1].kolok = at(-3);
  players[2].kolok = at(1.5);
  assert.deepEqual(orderByDistance(players, [0, 1, 2]), [1, 2, 0]);
});

test("a throw skims low, spins and moves cards, the same way every time", () => {
  const match = createParokMatch(["Kamu", "A"], "full", mulberry32(3));
  const run = () => {
    const sim = new ThrowSim(match.ground, { aim: ON_TARGET, power: 0.75 }, 9);
    let highest = 0;
    while (!sim.done) {
      sim.step();
      highest = Math.max(highest, sim.kolok.y);
    }
    return { sim, highest };
  };
  const { sim, highest } = run();
  assert.ok(highest < 0.45, `flew ${highest}`);
  assert.ok(sim.kolok.angle > 1 && sim.kolok.z < 1);
  assert.ok(sim.cards.some((c, i) => Math.hypot(c.x - match.ground[i].x, c.z - match.ground[i].z) > 0.3));
  assert.deepEqual(run().sim.cards, sim.cards);
});

test("pulling back sets the direction and strength", () => {
  assert.equal(pullShot(0, 5, 150), null);
  assert.equal(pullShot(0, -80, 150), null);
  const soft = pullShot(0, 60, 150)!;
  const hard = pullShot(0, 150, 150)!;
  assert.ok(soft.aim === 0 && soft.power < hard.power);
  assert.equal(hard.power, 1);
  // Pulled down and to the left, the kolok goes right.
  assert.ok(pullShot(-30, 100, 150)!.aim > 0);
  assert.equal(pullShot(-300, 20, 150)!.aim, PAROK.maxAim);
});

test("from six metres a well judged throw reaches the box, and no two are identical", () => {
  assert.equal(PAROK.throwDistance, 6);
  const stack = createParokMatch(["Kamu", "A"], "full", mulberry32(3)).ground;
  const runs = Array.from({ length: 20 }, (_, seed) => new ThrowSim(stack, { aim: ON_TARGET, power: 0.75 }, seed).run());
  const moved = runs.filter((s) => s.cards.some((c, i) => c.x !== stack[i].x || c.z !== stack[i].z)).length;
  assert.ok(moved >= 18, `only ${moved} of 20 reached the pile`);
  assert.ok(new Set(runs.map((s) => s.kolok.x.toFixed(4))).size >= 18);
});

const nobodyMoves = () => ({ x: 0, z: PAROK.throwDistance, angle: 0 });

test("a straight pull misses; straight ahead is not free", () => {
  const stack = createParokMatch(["Kamu", "A"], "full", mulberry32(3)).ground;
  const hits = Array.from({ length: 20 }, (_, seed) => new ThrowSim(stack, { aim: 0, power: 0.75 }, seed).run()).filter((s) =>
    s.cards.some((c, i) => c.x !== stack[i].x || c.z !== stack[i].z),
  ).length;
  assert.ok(hits <= 4, `${hits} of 20 straight throws hit`);
});

test("the chosen stake fills the pile and comes out of each stock once", () => {
  for (const ante of [1, 5, 30, 100]) {
    const match = createParokMatch(["Kamu", "A", "B"], "full", mulberry32(1), ante);
    assert.equal(match.ground.length, 3 * ante);
    assert.ok(match.players.every((p) => p.cards === 100 - ante));
    assert.equal(totalCards(match), 300);
  }
  assert.equal(createParokMatch(["Kamu", "A"], "full", mulberry32(1), 999).ante, 100);
  assert.equal(createParokMatch(["Kamu", "A"], "short", mulberry32(1), 30).ante, 10);
});

test("nudged cards stay stacked and none ever sinks under the ground", () => {
  const stack = createParokMatch(["Kamu", "A", "B", "C", "D"], "full", mulberry32(3)).ground;
  for (let seed = 0; seed < 10; seed++) {
    const sim = new ThrowSim(stack, { aim: ON_TARGET, power: 0.5 }, seed);
    let previous = sim.cards.map((c) => ({ x: c.x, z: c.z }));
    while (!sim.done) {
      sim.step();
      sim.cards.forEach((c, i) => {
        assert.ok(c.y >= PAROK.card.thickness / 2 - 1e-9);
        assert.ok(Math.hypot(c.x - previous[i].x, c.z - previous[i].z) < 0.1, "no card jumps");
      });
      previous = sim.cards.map((c) => ({ x: c.x, z: c.z }));
    }
  }
});

/** Lays every card outside the box, far from the others. */
const scattered = (match: ParokMatch, count = match.ground.length) =>
  match.ground.map((c, i) => (i < match.ground.length - count ? c : card(c.id, 1 + (i % 10) * 0.5, Math.floor(i / 10) * 0.5)));

test("a cycle is two throws each, the second from the kolok, farthest first", () => {
  const random = mulberry32(4);
  let match = createParokMatch(["Kamu", "A", "B"], "full", random);
  const opening = [...match.order];
  assert.deepEqual(throwOrigin(match), { x: PAROK.release.x, z: PAROK.throwDistance, turn: 0 });
  for (let i = 0; i < 3; i++) {
    const who = thrower(match);
    match = finishThrow(match, { cards: match.ground, kolok: { x: 0.2, z: -(who + 1), angle: 0 } }, random);
  }
  assert.equal(match.leg, 1);
  // Everyone waits across the box, and all three koloks still lie there.
  for (let i = 0; i < 3; i++) assert.ok(waitingSpot(0, i)[1] > 0 && waitingSpot(1, i)[1] < 0);
  assert.ok(match.players.every((p) => p.kolok !== null));
  assert.deepEqual(match.order, [2, 1, 0]);
  assert.deepEqual([throwOrigin(match).x, throwOrigin(match).z], [0.2, -3]);
  // Player 1 takes five cards in the second throws.
  const before = match.ground.length;
  for (let i = 0; i < 3; i++) {
    const who = thrower(match);
    const cards = who === 1 ? scattered(match, 5) : match.ground;
    match = finishThrow(match, { cards, kolok: { x: 0, z: -1, angle: 0 } }, random);
  }
  assert.equal(match.round, 2);
  assert.equal(match.leg, 0);
  assert.deepEqual(match.order, [1, ...opening.filter((i) => i !== 1)]);
  assert.deepEqual(match.lastCycle, [0, 5, 0]);
  // The leftover cards stay put under the new stake.
  assert.equal(match.ground.length, before - 5 + 30);
  assert.equal(totalCards(match), 300);
  assert.ok(match.players.every((p) => p.kolok === null));
});

test("a player with nothing left to stake is out", () => {
  let match = createParokMatch(["Kamu", "A", "B"], "full", mulberry32(8));
  match.players[0].cards = 0;
  match = { ...match, turn: match.order.indexOf(1) };
  match = finishThrow(match, { cards: scattered(match), kolok: nobodyMoves() }, mulberry32(5));
  assert.equal(match.players[0].out, true);
  assert.equal(match.over, false);
  assert.ok(!match.order.includes(0));
});

const straight = { x: 0, z: 4, turn: 0 };
const apart = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const REACH = PAROK.kolok.radius * 0.85;

test("a kolok strikes a resting or a sliding kolok and never ends inside it", () => {
  for (const vx of [0, 0.4]) {
    const sim = new ThrowSim([], { aim: 0, power: 0.5 }, 1, straight, [{ owner: 1, x: -0.02 - vx * 0.2, z: 2, angle: 0, vx }]).run();
    const other = sim.others[0];
    assert.ok(other.z < 1.9, "knocked on");
    assert.ok(apart(sim.kolok, other) >= REACH * 2 - 0.005);
    assert.ok(sim.kolok.y >= PAROK.kolok.halfThickness);
  }
});

test("a kolok pushes cards aside instead of passing through, then meets a kolok", () => {
  const cards = [card(1, 0, 2), card(2, 0.1, 1.2)];
  const sim = new ThrowSim(cards, { aim: 0, power: 0.6 }, 2, straight, [{ owner: 1, x: 0, z: 0.4, angle: 0 }]);
  let touched = 0;
  while (!sim.done) {
    sim.step();
    for (const c of sim.cards) if (c.z !== 2 && c.z !== 1.2) touched++;
  }
  assert.ok(touched > 0 && sim.others[0].z !== 0.4);
  for (const k of [sim.kolok, sim.others[0]]) for (const c of sim.cards) assert.ok(apart(k, c) >= REACH + PAROK.card.halfW - 0.02, "no card inside a kolok");
  assert.ok(STEP * 10 < REACH, "too slow a step to skip past anything");
});

test("the game ends when only one player can stake", () => {
  let match = createParokMatch(["Kamu", "A"], "full", mulberry32(8));
  match.players[1].cards = 0;
  match = { ...match, turn: match.order.indexOf(0) };
  match = finishThrow(match, { cards: scattered(match), kolok: nobodyMoves() }, mulberry32(5));
  assert.equal(match.over, true);
  assert.deepEqual(parokWinners(match), [0]);
});

function play(length: ParokMatch["length"], seed: number, names = ["Kamu", "A", "B"], ante = 10, limit = 20000) {
  const random = mulberry32(seed);
  let match = createParokMatch(names, length, random, ante);
  let throws = 0;
  let claimed = 0;
  while (!match.over && throws < limit) {
    const sim = new ThrowSim(match.ground, botThrow(match.ground, random, throwOrigin(match)), seed * 100000 + throws, throwOrigin(match)).run();
    const who = thrower(match);
    assert.equal(match.players[who].out, false);
    match = finishThrow(match, { cards: sim.cards, kolok: sim.kolok }, random);
    claimed += match.lastClaim!.count;
    throws++;
    assert.equal(totalCards(match), names.length * PAROK.startingCards);
    assert.ok(match.players.every((p) => p.cards >= 0));
    assert.equal(new Set(match.ground.map((c) => c.id)).size, match.ground.length);
  }
  return { match, throws, claimed };
}

test("a short game ends after three rounds with every card accounted for", () => {
  const { match, throws, claimed } = play("short", 4);
  assert.equal(match.over, true);
  assert.equal(match.round, PAROK.shortRounds);
  assert.equal(match.ground.length, 0);
  assert.ok(parokWinners(match).length >= 1);
  console.log(`short game: ${throws} throws, ${(claimed / throws).toFixed(1)} cards per throw`);
});

test("a long game keeps every card accounted for, throw after throw", () => {
  // A whole match can run for thousands of throws, so only a stretch of it is played.
  const { throws } = play("full", 3, ["Kamu", "A", "B"], 30, 150);
  assert.ok(throws > 0);
});

