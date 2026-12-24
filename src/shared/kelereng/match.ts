/**
 * Playing shots without a screen: used by the game, the server's Hall of Fame
 * validation and the tests.
 */
import { getShooter, type ShooterId, type ShooterSpec } from "../../config/marbles";
import type { Stage } from "../../config/stages";
import { resolveTurn, type MatchState, type TurnResult } from "../../game/marble/rules";
import type { AimInput } from "../protocol";
import { quantizeAim, shotFromAim } from "../shot";
import { planShotNow } from "./ai";
import { newMatch, rivalContext, rivalOf, skipTurn, stageOf, type GameSetup, type Move } from "./setup";
import { ShotSimulation } from "./simulation";

export * from "./setup";

export function settle(match: MatchState, simulation: ShotSimulation): TurnResult {
  const outcome = simulation.outcome();
  return resolveTurn({ ...match, targets: simulation.restingTargets(match.targets) }, outcome);
}

/** One whole shot without rendering. */
export function playShot(match: MatchState, stage: Stage, shooter: ShooterSpec, aim: AimInput): TurnResult {
  const simulation = new ShotSimulation(match.targets, shooter, shotFromAim(quantizeAim(aim), stage), stage);
  simulation.run();
  const result = settle(match, simulation);
  simulation.dispose();
  return result;
}

/**
 * Replays a finished challenge from the player's moves alone. The computer's
 * shots are worked out again here, so a browser cannot claim a result it did
 * not play. Returns null when the moves do not form exactly one whole match.
 */
export function replayChallenge(
  setup: Extract<GameSetup, { kind: "tantangan" }>,
  seed: number,
  shooter: ShooterId,
  moves: readonly Move[],
): MatchState | null {
  const stage = stageOf(setup);
  const rival = rivalOf(setup, shooter)!;
  const mine = getShooter(shooter);
  let match = newMatch(setup, seed);
  let used = 0;
  while (!match.over) {
    if (match.turn === 0) {
      if (used >= moves.length) return null;
      const move = moves[used++];
      match = (move ? playShot(match, stage, mine, move) : skipTurn(match)).state;
    } else {
      const aim = planShotNow(rivalContext(match, stage, rival, seed));
      match = playShot(match, stage, rival.shooter, aim).state;
    }
  }
  return used === moves.length ? match : null;
}
