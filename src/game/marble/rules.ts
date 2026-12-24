/**
 * Pure match rules: no React, Three.js or physics imports.
 * A future authoritative server can run this file unchanged.
 */
import { stageTargets } from "../../config/stages";

export type MatchMode = "solo" | "versus";
export type PlayerIndex = 0 | 1;

export interface TargetMarble {
  id: number;
  x: number;
  z: number;
  points: number;
}

export interface PlayerState {
  score: number;
  collected: number;
  shotsLeft: number;
}

export interface MatchState {
  mode: MatchMode;
  players: PlayerState[];
  turn: PlayerIndex;
  targets: TargetMarble[];
  shotsTaken: number;
  over: boolean;
  goal?: number;
  insidePenalty?: boolean;
}

/** What a client sends to shoot; the only input a server would need. */
export interface ShotCommand {
  originX: number;
  originZ: number;
  /** Heading in radians: direction = (sin h, cos h). */
  heading: number;
  /** 0..1 */
  power: number;
}

export interface ShotOutcome {
  knockedIds: number[];
  /** True when the shooter marble came to rest inside the circle. */
  shooterStayedInside: boolean;
}

export interface TurnResult {
  state: MatchState;
  gained: number;
  goAgain: boolean;
}

export const SHOTS_PER_PLAYER: Record<MatchMode, number> = { solo: 10, versus: 8 };

export const createTargets = (random: () => number = Math.random): TargetMarble[] => stageTargets("halaman", random);

export interface MatchOptions {
  targets?: TargetMarble[];
  shots?: number;
  /** Points that finish the match immediately (adventure levels). */
  goal?: number;
  /** A shooter left inside the circle costs one extra shot. */
  insidePenalty?: boolean;
}

export function createMatch(mode: MatchMode, random?: () => number, options: MatchOptions = {}): MatchState {
  const shots = options.shots ?? SHOTS_PER_PLAYER[mode];
  const player = (): PlayerState => ({ score: 0, collected: 0, shotsLeft: shots });
  return {
    mode,
    players: mode === "solo" ? [player()] : [player(), player()],
    turn: 0,
    targets: options.targets ?? createTargets(random),
    shotsTaken: 0,
    over: false,
    goal: options.goal,
    insidePenalty: options.insidePenalty,
  };
}

/**
 * Traditional rule: knock at least one marble out and keep your shooter outside
 * the circle, and you shoot again without using up a shot.
 */
export function resolveTurn(state: MatchState, outcome: ShotOutcome): TurnResult {
  const knocked = state.targets.filter((t) => outcome.knockedIds.includes(t.id));
  const gained = knocked.reduce((sum, t) => sum + t.points, 0);
  const targets = state.targets.filter((t) => !outcome.knockedIds.includes(t.id));
  const goAgain = knocked.length > 0 && !outcome.shooterStayedInside && targets.length > 0;
  const cost = goAgain ? 0 : state.insidePenalty && outcome.shooterStayedInside ? 2 : 1;

  const players = state.players.map((p, i) =>
    i === state.turn
      ? {
          score: p.score + gained,
          collected: p.collected + knocked.length,
          shotsLeft: Math.max(0, p.shotsLeft - cost),
        }
      : p,
  );

  let turn = state.turn;
  if (!goAgain && state.mode === "versus") {
    const other: PlayerIndex = state.turn === 0 ? 1 : 0;
    if (players[other].shotsLeft > 0) turn = other;
  }

  const reached = state.goal !== undefined && players[state.turn].score >= state.goal;
  const over = reached || targets.length === 0 || players.every((p) => p.shotsLeft <= 0);
  return { state: { ...state, players, targets, turn, over, shotsTaken: state.shotsTaken + 1 }, gained, goAgain };
}

/** `null` means a draw. Solo matches always return player 0. */
export function winnerOf(state: MatchState): PlayerIndex | null {
  if (state.players.length === 1) return 0;
  const [a, b] = state.players;
  if (a.score === b.score) return null;
  return a.score > b.score ? 0 : 1;
}

/** 0–3 stars for a solo match. */
export function soloStars(score: number): number {
  if (score >= 12) return 3;
  if (score >= 8) return 2;
  if (score >= 3) return 1;
  return 0;
}
