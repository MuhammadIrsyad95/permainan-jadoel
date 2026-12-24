/**
 * What is being played and how it starts. Kept free of the physics engine so the
 * menus do not have to download it.
 */
import { LEVELS } from "../../config/adventure";
import { getShooter, type ShooterId, type ShooterSpec } from "../../config/marbles";
import { getOpponent, IMPOSSIBLE_AI, type AiProfile, type OpponentId } from "../../config/opponents";
import { stageTargets, STAGES, type Stage, type StageId } from "../../config/stages";
import { createMatch, resolveTurn, type MatchState, type TurnResult } from "../../game/marble/rules";
import { mulberry32, seedFor } from "../rng";
import type { AimInput } from "../protocol";
import type { AiContext } from "./ai";

/** A player's turn: the aim they flicked, or null when their time ran out. */
export type Move = AimInput | null;

/** Shots each in a challenge match. */
export const CHALLENGE_SHOTS = 8;

export type GameSetup =
  /** Free practice, alone or against Udin. */
  | { kind: "latihan"; versus: boolean }
  | { kind: "tutorial" }
  | { kind: "tantangan"; opponent: OpponentId; impossible: boolean }
  | { kind: "petualangan"; level: number };

/** Udin, the easy practice partner. */
export const UDIN_AI: AiProfile = {
  candidates: 4,
  bank: 0,
  aimError: 0.06,
  powerError: 0.14,
  lapse: 0.1,
  caution: 0,
  strategy: 0,
  roam: 3.2,
};

export const stageOf = (setup: GameSetup): Stage =>
  STAGES[setup.kind === "petualangan" ? (LEVELS[setup.level].stage as StageId) : "halaman"];

export function newMatch(setup: GameSetup, seed: number): MatchState {
  const random = mulberry32(seed);
  const targets = stageTargets(stageOf(setup).id, random);
  if (setup.kind === "petualangan") {
    const { goal, shots, insidePenalty } = LEVELS[setup.level];
    return createMatch("solo", random, { targets, goal, shots, insidePenalty });
  }
  if (setup.kind === "tutorial") return createMatch("solo", random, { targets, shots: 99 });
  if (setup.kind === "tantangan") return createMatch("versus", random, { targets, shots: CHALLENGE_SHOTS });
  return createMatch(setup.versus ? "versus" : "solo", random, { targets });
}

/** The computer's side of a versus match; null when there is none. */
export function rivalOf(setup: GameSetup, playerShooter: ShooterId): { name: string; ai: AiProfile; shooter: ShooterSpec } | null {
  if (setup.kind === "tantangan") {
    const opponent = getOpponent(setup.opponent);
    return { name: opponent.name, ai: setup.impossible ? IMPOSSIBLE_AI : opponent.ai, shooter: getShooter(opponent.shooter) };
  }
  if (setup.kind === "latihan" && setup.versus) {
    return { name: "Udin", ai: UDIN_AI, shooter: getShooter(playerShooter === "susu" ? "bening" : "susu") };
  }
  return null;
}

/** Everything the computer needs to plan the current turn; the same seed gives the same shot. */
export function rivalContext(
  match: MatchState,
  stage: Stage,
  rival: { ai: AiProfile; shooter: ShooterSpec },
  seed: number,
): AiContext {
  const random = mulberry32(seedFor(seed, match.shotsTaken));
  // Where the character happens to be standing when its turn starts.
  const standing = random() * Math.PI * 2 - Math.PI;
  return { match, stage, shooter: rival.shooter, profile: rival.ai, standing, random };
}

/** A turn the player let run out. */
export const skipTurn = (match: MatchState): TurnResult => resolveTurn(match, { knockedIds: [], shooterStayedInside: false });
