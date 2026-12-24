import assert from "node:assert/strict";
import { test } from "node:test";
import { OPPONENTS } from "../src/config/opponents";
import { useGame } from "../src/store/game";
import { levelUnlocked, opponentUnlocked, useProgress } from "../src/store/progress";

/** Finishes the current match with the given scores. */
function finish(mine: number, theirs: number) {
  const { match, finishShot } = useGame.getState();
  const players = match.players.map((p, i) => ({ ...p, score: i === 0 ? mine : theirs, shotsLeft: 0 }));
  finishShot({ state: { ...match, players, over: true }, gained: 0, goAgain: false });
}

test("only a win unlocks the next champion, and Impossible comes after Rudi", () => {
  assert.equal(opponentUnlocked(0, 0), true);
  assert.equal(opponentUnlocked(0, 1), false);

  const play = (i: number, impossible = false) =>
    useGame.getState().startMatch({ kind: "tantangan", opponent: OPPONENTS[i].id, impossible });
  play(0);
  finish(3, 6);
  assert.equal(useProgress.getState().beaten, 0);
  play(0);
  finish(6, 6);
  assert.equal(useProgress.getState().beaten, 0, "a draw is not a win");

  for (let i = 0; i < OPPONENTS.length; i++) {
    play(i);
    finish(7, 2);
    assert.equal(useProgress.getState().beaten, i + 1);
  }
  assert.equal(useProgress.getState().impossible, false);
  play(7, true);
  finish(7, 2);
  assert.equal(useProgress.getState().impossible, true);
  assert.equal(useProgress.getState().beaten, OPPONENTS.length);
});

test("adventure levels open in order and keep the best stars", () => {
  const go = () => useGame.getState().startMatch({ kind: "petualangan", level: 0 });
  assert.equal(levelUnlocked(useProgress.getState().stars, 1), false);
  go();
  finish(2, 0);
  assert.equal(useProgress.getState().stars[0], 0);
  useProgress.getState().completeLevel(0, 3);
  useProgress.getState().completeLevel(0, 1);
  assert.equal(useProgress.getState().stars[0], 3);
  assert.equal(levelUnlocked(useProgress.getState().stars, 1), true);
});
