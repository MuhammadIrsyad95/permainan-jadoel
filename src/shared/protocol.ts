/**
 * Messages exchanged between the browser and the game server.
 * Pure TypeScript: imported by both sides.
 */
import type { CharacterLook } from "../config/character";
import type { ShooterId } from "../config/marbles";
import type { MatchState } from "../game/marble/rules";

export const ROOM_NAMES = { kelereng: "kelereng", petak: "petak_umpet" } as const;
export type OnlineGame = keyof typeof ROOM_NAMES;

export const SERVER_PORT = 2567;
export const CODE_LENGTH = 6;
export const NAME_MAX = 14;

export interface PlayerProfile {
  name: string;
  look: CharacterLook;
  shooter: ShooterId;
}

export interface JoinOptions {
  profile: PlayerProfile;
  private?: boolean;
}

export interface RoomPlayer extends PlayerProfile {
  /** Stable slot inside the room. */
  seat: number;
  ready: boolean;
  connected: boolean;
  host: boolean;
  /** Running score across rounds in this room. */
  wins: number;
}

export type RoomStage = "lobby" | "playing" | "over";

export interface RoomInfo {
  code: string;
  game: OnlineGame;
  private: boolean;
  stage: RoomStage;
  maxPlayers: number;
  minPlayers: number;
  players: RoomPlayer[];
}

// ── Kelereng ──────────────────────────────────────────────────────────────

/** Where a player stands and aims; the server derives the shot from this. */
export interface AimInput {
  angle: number;
  radius: number;
  offset: number;
  power: number;
}

export interface KelerengMatchMessage {
  match: MatchState;
  phase: "aim" | "rolling" | "over";
  /** Milliseconds left for the current shot; 0 when no clock is running. */
  turnMs: number;
  /** Increases each time a new match starts. */
  round: number;
  note: string;
  /** Set when the match ended because someone left. */
  forfeitBy: number | null;
}

/** Marble positions while they are moving. */
export interface BallsMessage {
  shooter: { seat: number; x: number; y: number; z: number } | null;
  /** [id, x, y, z] */
  targets: [number, number, number, number][];
}

export interface SfxMessage {
  kind: "clack" | "flick" | "score";
  strength: number;
}

// ── Petak Umpet ───────────────────────────────────────────────────────────

export type PetakPhase = "lobby" | "hiding" | "seeking" | "over";
export type PetakRole = "seeker" | "hider";
export type PetakStatus = "playing" | "found" | "safe";

export interface PetakPlayerState {
  seat: number;
  role: PetakRole;
  status: PetakStatus;
  score: number;
}

export interface PetakRoundMessage {
  phase: PetakPhase;
  msLeft: number;
  round: number;
  players: PetakPlayerState[];
  note: string;
}

export interface PetakVisiblePlayer {
  seat: number;
  x: number;
  z: number;
  heading: number;
  moving: boolean;
}

/** Sent separately to each client: only what that player is allowed to see. */
export interface PetakSnapshot {
  players: PetakVisiblePlayer[];
}

export interface PetakInput {
  x: number;
  z: number;
}

// ── Validation ────────────────────────────────────────────────────────────

export function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

const asRecord = (value: unknown): Record<string, unknown> =>
  typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};

export function cleanName(value: unknown): string {
  const text = typeof value === "string" ? value : "";
  // Letters, numbers, spaces and a little punctuation; no control or markup characters.
  const cleaned = text.replace(/[^\p{L}\p{N} ._-]/gu, "").replace(/\s+/g, " ").trim().slice(0, NAME_MAX);
  return cleaned || "Anak Kampung";
}

const OUTFITS = ["seragam", "kaos", "pramuka"] as const;
const HAIRS = ["cepak", "kuncir", "poni"] as const;
const HATS = ["polos", "peci", "topi"] as const;
const SHOOTER_IDS = ["bening", "jumbo", "matakucing", "susu"] as const;

const oneOf = <T extends string>(value: unknown, options: readonly T[]): T =>
  options.includes(value as T) ? (value as T) : options[0];

export function cleanProfile(value: unknown): PlayerProfile {
  const profile = asRecord(value);
  const look = asRecord(profile.look);
  const skin = typeof look.skin === "string" && /^#[0-9a-f]{6}$/i.test(look.skin) ? look.skin : "#d99a6c";
  return {
    name: cleanName(profile.name),
    shooter: oneOf(profile.shooter, SHOOTER_IDS),
    look: { outfit: oneOf(look.outfit, OUTFITS), hair: oneOf(look.hair, HAIRS), hat: oneOf(look.hat, HATS), skin },
  };
}

export function parseAim(value: unknown): AimInput | null {
  const { angle, radius, offset, power } = asRecord(value);
  if (!isFiniteNumber(angle) || !isFiniteNumber(radius) || !isFiniteNumber(offset) || !isFiniteNumber(power)) return null;
  return { angle, radius, offset, power };
}

/** A movement direction, never longer than 1. */
export function parseMove(value: unknown): PetakInput | null {
  const { x, z } = asRecord(value);
  if (!isFiniteNumber(x) || !isFiniteNumber(z)) return null;
  const length = Math.hypot(x, z);
  return length > 1 ? { x: x / length, z: z / length } : { x, z };
}
