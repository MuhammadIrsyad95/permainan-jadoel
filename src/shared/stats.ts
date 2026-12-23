/** Leaderboard records and how they are counted. Used by the server (writes) and browser (reads). */
import type { CharacterLook } from "../config/character";
import type { PlayerProfile } from "./protocol";

export type Outcome = "win" | "loss" | "draw";

export interface StoredStats {
  nickname: string;
  look: CharacterLook;
  matches: number;
  wins: number;
  losses: number;
  /** wins / matches, 0–1. */
  winRate: number;
  updatedAt: number;
}

export function addResult(current: StoredStats | null, profile: PlayerProfile, outcome: Outcome, now: number): StoredStats {
  const matches = (current?.matches ?? 0) + 1;
  const wins = (current?.wins ?? 0) + (outcome === "win" ? 1 : 0);
  return {
    nickname: profile.name,
    look: profile.look,
    matches,
    wins,
    losses: (current?.losses ?? 0) + (outcome === "loss" ? 1 : 0),
    winRate: Math.round((wins / matches) * 1000) / 1000,
    updatedAt: now,
  };
}

/** Most wins first, then the better win rate, then fewer matches. */
export function rank<T extends StoredStats>(entries: T[]): T[] {
  return [...entries].sort((a, b) => b.wins - a.wins || b.winRate - a.winRate || a.matches - b.matches);
}
