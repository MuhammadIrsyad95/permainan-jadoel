import assert from "node:assert/strict";
import { test } from "node:test";
import { PAROK } from "../src/config/parok";
import { mulberry32 } from "../src/shared/rng";
import { pullShot } from "../src/shared/parok/aim";
import { botThrow } from "../src/shared/parok/bot";
import { claimable, touchesBox, type Card } from "../src/shared/parok/cards";
import { createParokMatch, finishThrow, orderByDistance, parokWinners, thrower, throwSide, totalCards, type ParokMatch } from "../src/shared/parok/match";
import { ThrowSim } from "../src/shared/parok/physics";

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

test("clearing the box mid cycle refills it without giving anyone two turns", () => {
  let match = createParokMatch(["Kamu", "A", "B"], "full", mulberry32(2));
  const order = [...match.order];
  // The first thrower takes every card.
  const away = match.ground.map((c, i) => card(c.id, 1 + (i % 10) * 0.5, Math.floor(i / 10) * 0.5));
  match = finishThrow(match, { cards: away, kolok: nobodyMoves() }, mulberry32(5));
  assert.equal(match.round, 2);
  assert.equal(thrower(match), order[1]);
  assert.equal(match.players[order[0]].won, 30);
  assert.equal(totalCards(match), 300);
});

test("a friend with no cards left drops out and is never called again", () => {
  let match = createParokMatch(["Kamu", "A", "B"], "full", mulberry32(2));
  match.players[2].cards = 0;
  const away = match.ground.map((c, i) => card(c.id, 1 + (i % 10) * 0.5, Math.floor(i / 10) * 0.5));
  match = finishThrow(match, { cards: away, kolok: nobodyMoves() }, mulberry32(5));
  const throwerOut = match.players[2].out;
  if (throwerOut) {
    assert.ok(!match.order.includes(2));
    assert.equal(match.over, false);
    assert.equal(match.ground.length, 20);
  } else assert.ok(match.players[2].cards > 0);
});

test("the throwing side swaps every time everyone has thrown, and the far kolok leads", () => {
  const random = mulberry32(4);
  let match = createParokMatch(["Kamu", "A", "B"], "full", random);
  const sides: number[] = [];
  for (let cycle = 0; cycle < 4; cycle++) {
    const order = [...match.order];
    for (let i = 0; i < 3; i++) {
      assert.equal(thrower(match), order[i]);
      sides.push(throwSide(match));
      // Whoever is player 2 lands farthest, player 0 nearest.
      const who = thrower(match);
      match = finishThrow(match, { cards: match.ground, kolok: { x: 0, z: (who + 1) * (cycle % 2 ? 1 : -1), angle: 0 } }, random);
    }
    assert.deepEqual(match.order, [2, 1, 0]);
  }
  assert.deepEqual(sides, [1, 1, 1, -1, -1, -1, 1, 1, 1, -1, -1, -1]);
});

test("a throw from the far side is the same throw, turned round", () => {
  const stack = createParokMatch(["Kamu", "A"], "full", mulberry32(3)).ground;
  const turned = stack.map((c) => ({ ...c, x: -c.x, z: -c.z }));
  const a = new ThrowSim(stack, { aim: ON_TARGET, power: 0.75 }, 9, 1).run();
  const b = new ThrowSim(turned, { aim: ON_TARGET, power: 0.75 }, 9, -1).run();
  assert.ok(Math.abs(a.kolok.x + b.kolok.x) < 1e-6 && Math.abs(a.kolok.z + b.kolok.z) < 1e-6);
  assert.ok(b.kolok.z > 0, "crosses to the other half");
});

test("twenty cards each, round after round, until the stock runs short", () => {
  let match = createParokMatch(["Kamu", "A", "B"], "full", mulberry32(2), 20);
  match.players[1].cards = 27;
  match.players[2].cards = 7;
  const total = totalCards(match);
  const stakes: number[] = [];
  for (let i = 0; i < 3; i++) {
    // The thrower clears the box, so everyone stakes again.
    const before = match.players.map((p) => p.cards);
    const who = thrower(match);
    const won = match.ground.length;
    const away = match.ground.map((c, n) => card(c.id, 1 + (n % 10) * 0.5, Math.floor(n / 10) * 0.5));
    match = finishThrow(match, { cards: away, kolok: nobodyMoves() }, mulberry32(5));
    stakes.push(match.ground.length);
    assert.equal(totalCards(match), total);
    match.players.forEach((p, n) => assert.equal(p.cards, Math.max(0, before[n] + (n === who ? won : 0) - 20)));
    if (match.over) break;
  }
  assert.ok(stakes.every((n) => n > 0 && n <= 60));
});

test("a knocked out player leaves the friends to finish", () => {
  let match = createParokMatch(["Kamu", "A", "B"], "full", mulberry32(8));
  match.players[0].cards = 0;
  match = { ...match, turn: match.order.indexOf(1) };
  const away = match.ground.map((c, i) => card(c.id, 1 + (i % 10) * 0.5, Math.floor(i / 10) * 0.5));
  match = finishThrow(match, { cards: away, kolok: nobodyMoves() }, mulberry32(5));
  assert.equal(match.players[0].out, true);
  assert.equal(match.over, false);
  assert.ok(!match.order.includes(0));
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

function play(length: ParokMatch["length"], seed: number, names = ["Kamu", "A", "B"], ante = 10, limit = 20000) {
  const random = mulberry32(seed);
  let match = createParokMatch(names, length, random, ante);
  let throws = 0;
  let claimed = 0;
  while (!match.over && throws < limit) {
    const sim = new ThrowSim(match.ground, botThrow(match.ground, random, throwSide(match)), seed * 100000 + throws, throwSide(match)).run();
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

test("the game ends when only one player still has cards, and a beaten player ends it at once", () => {
  for (const loser of [0, 1]) {
    let match = createParokMatch(["Kamu", "A"], "full", mulberry32(8));
    match.players[loser].cards = 0;
    // Whoever is beaten must not be the one to take the cards.
    match = { ...match, turn: match.order.indexOf(1 - loser) };
    const away = match.ground.map((c, i) => card(c.id, 1 + (i % 10) * 0.5, Math.floor(i / 10) * 0.5));
    match = finishThrow(match, { cards: away, kolok: nobodyMoves() }, mulberry32(5));
    assert.equal(match.over, true);
    assert.equal(match.players[loser].out, true);
    assert.deepEqual(parokWinners(match), [1 - loser]);
  }
});
