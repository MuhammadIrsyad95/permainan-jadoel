import assert from "node:assert/strict";
import { test } from "node:test";
import { planBotShot } from "../src/game/marble/bot.ts";
import { createMatch, createTargets, resolveTurn, soloStars, winnerOf } from "../src/game/marble/rules.ts";

test("targets start inside the circle with one golden marble", () => {
  const targets = createTargets();
  assert.equal(targets.length, 10);
  assert.equal(targets.filter((t) => t.points === 3).length, 1);
  assert.ok(targets.every((t) => Math.hypot(t.x, t.z) < 2));
});

test("a miss uses a shot and passes the turn in versus", () => {
  const { state, gained, goAgain } = resolveTurn(createMatch("versus"), { knockedIds: [], shooterStayedInside: false });
  assert.equal(gained, 0);
  assert.equal(goAgain, false);
  assert.equal(state.turn, 1);
  assert.equal(state.players[0].shotsLeft, 7);
});

test("knocking a marble out grants another shot for free", () => {
  const { state, gained, goAgain } = resolveTurn(createMatch("versus"), { knockedIds: [0, 1], shooterStayedInside: false });
  assert.equal(gained, 4);
  assert.equal(goAgain, true);
  assert.equal(state.turn, 0);
  assert.equal(state.players[0].shotsLeft, 8);
  assert.equal(state.targets.length, 8);
});

test("a shooter left inside the circle scores but loses the turn", () => {
  const { state, goAgain } = resolveTurn(createMatch("versus"), { knockedIds: [1], shooterStayedInside: true });
  assert.equal(goAgain, false);
  assert.equal(state.turn, 1);
  assert.equal(state.players[0].score, 1);
});

test("the match ends when shots or marbles run out", () => {
  let state = createMatch("solo");
  for (let i = 0; i < 10; i++) state = resolveTurn(state, { knockedIds: [], shooterStayedInside: false }).state;
  assert.equal(state.over, true);

  const all = createMatch("solo");
  const cleared = resolveTurn(all, { knockedIds: all.targets.map((t) => t.id), shooterStayedInside: false });
  assert.equal(cleared.state.over, true);
  assert.equal(cleared.goAgain, false);
});

test("winner and stars", () => {
  const match = createMatch("versus");
  assert.equal(winnerOf(match), null);
  assert.equal(winnerOf(resolveTurn(match, { knockedIds: [1], shooterStayedInside: false }).state), 0);
  assert.equal(soloStars(2), 0);
  assert.equal(soloStars(12), 3);
});

test("the bot plans a legal shot towards a marble", () => {
  const config = { standRadius: 4.3, handReach: 0.6, maxSpeed: 12.5, minSpeed: 3, deceleration: 3.4, jitter: 0 };
  const targets = createTargets(() => 0.5);
  const { shot } = planBotShot(targets, config, () => 0.5);
  assert.ok(shot.power > 0 && shot.power <= 1);
  assert.ok(Math.hypot(shot.originX, shot.originZ) > 3);
});
