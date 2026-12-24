/**
 * Hall of Fame rules, independent of the database. The browser is trusted with
 * nothing but its own moves: the seed comes from here, the computer's shots are
 * recomputed here, and only this code writes an entry.
 */
import { randomInt } from "node:crypto";
import { FINAL_BOSS } from "../config/opponents";
import { SHOOTERS, type ShooterId } from "../config/marbles";
import { winnerOf } from "../game/marble/rules";
import type { HallEntry } from "../shared/hall";
import { replayChallenge, type Move } from "../shared/kelereng/match";
import { initPhysics } from "../shared/kelereng/simulation";
import { cleanName, parseAim } from "../shared/protocol";

export interface Ticket {
  seed: number;
  impossible: boolean;
  issuedAt: number;
}

export interface HallStore {
  putTicket(uid: string, ticket: Ticket): Promise<void>;
  /** Reads and removes in one step, so a ticket can be used once. */
  takeTicket(uid: string): Promise<Ticket | null>;
  nickname(uid: string): Promise<string | null>;
  updateEntry(uid: string, change: (current: HallEntry | null) => HallEntry): Promise<void>;
  list(): Promise<HallEntry[]>;
}

export class HallError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export const TICKET_LIFETIME_MS = 60 * 60 * 1000;
/** A real match takes far longer than this; guards against scripted resubmits. */
export const MIN_MATCH_MS = 5000;
/** Eight shots, plus at most one free shot for every marble on the table. */
const MAX_MOVES = 20;

export async function startRanked(store: HallStore, uid: string, body: unknown, now = Date.now()) {
  const impossible = (body as { impossible?: unknown } | null)?.impossible === true;
  const seed = randomInt(0, 0xffffffff);
  await store.putTicket(uid, { seed, impossible, issuedAt: now });
  return { seed };
}

function parseSubmission(body: unknown): { shooter: ShooterId; moves: Move[] } {
  const { shooter, moves } = (body ?? {}) as { shooter?: unknown; moves?: unknown };
  const spec = SHOOTERS.find((s) => s.id === shooter);
  if (!spec || !Array.isArray(moves) || moves.length === 0 || moves.length > MAX_MOVES) {
    throw new HallError("Data pertandingan tidak lengkap.", 400);
  }
  return {
    shooter: spec.id,
    moves: moves.map((move) => {
      if (move === null) return null;
      const aim = parseAim(move);
      if (!aim) throw new HallError("Data sentilan tidak sah.", 400);
      return aim;
    }),
  };
}

export async function submitRanked(store: HallStore, uid: string, body: unknown, now = Date.now()) {
  const { shooter, moves } = parseSubmission(body);
  const ticket = await store.takeTicket(uid);
  if (!ticket) throw new HallError("Pertandingan ini tidak terdaftar atau sudah diperiksa.", 409);
  const age = now - ticket.issuedAt;
  if (age > TICKET_LIFETIME_MS) throw new HallError("Pertandingan sudah kedaluwarsa.", 410);
  if (age < MIN_MATCH_MS) throw new HallError("Pertandingan terlalu singkat.", 400);

  await initPhysics();
  const setup = { kind: "tantangan", opponent: FINAL_BOSS.id, impossible: ticket.impossible } as const;
  const match = replayChallenge(setup, ticket.seed, shooter, moves);
  if (!match || winnerOf(match) !== 0) return { recorded: false };

  const name = cleanName(await store.nickname(uid));
  await store.updateEntry(uid, (current) => ({
    name,
    lastDefeated: FINAL_BOSS.name,
    achievedAt: current?.achievedAt ?? now,
    impossible: Boolean(current?.impossible) || ticket.impossible,
    impossibleAt: current?.impossibleAt || (ticket.impossible ? now : 0) || null,
  }));
  return { recorded: true };
}

/** Impossible conquerors first, then whoever got there earliest. */
export const rankHall = (entries: HallEntry[]) =>
  [...entries].sort((a, b) => Number(b.impossible) - Number(a.impossible) || a.achievedAt - b.achievedAt);
