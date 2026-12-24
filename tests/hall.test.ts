import assert from "node:assert/strict";
import { before, test } from "node:test";
import { getShooter } from "../src/config/marbles";
import { IMPOSSIBLE_AI } from "../src/config/opponents";
import { winnerOf } from "../src/game/marble/rules";
import { MIN_MATCH_MS, startRanked, submitRanked, TICKET_LIFETIME_MS, type HallStore, type Ticket } from "../src/server/hall";
import type { HallEntry } from "../src/shared/hall";
import { planShotNow } from "../src/shared/kelereng/ai";
import { newMatch, playShot, replayChallenge, rivalContext, rivalOf, stageOf, type Move } from "../src/shared/kelereng/match";
import { initPhysics } from "../src/shared/kelereng/simulation";

function memoryStore() {
  const tickets = new Map<string, Ticket>();
  const entries = new Map<string, HallEntry>();
  const store: HallStore = {
    async putTicket(uid, ticket) {
      tickets.set(uid, ticket);
    },
    async takeTicket(uid) {
      const ticket = tickets.get(uid) ?? null;
      tickets.delete(uid);
      return ticket;
    },
    async nickname() {
      return "Budi <script>";
    },
    async updateEntry(uid, change) {
      entries.set(uid, change(entries.get(uid) ?? null));
    },
    async list() {
      return [...entries.values()];
    },
  };
  return { store, tickets, entries };
}

const SETUP = { kind: "tantangan", opponent: "rudikaluang", impossible: false } as const;

/** Plays the player's side with a very strong computer until one seed is won. */
let winning: { seed: number; moves: Move[] };

before(async () => {
  await initPhysics();
  const stage = stageOf(SETUP);
  const rival = rivalOf(SETUP, "bening")!;
  const me = { ai: IMPOSSIBLE_AI, shooter: getShooter("bening") };
  for (let seed = 1; seed < 40; seed++) {
    let match = newMatch(SETUP, seed);
    const moves: Move[] = [];
    while (!match.over) {
      const mine = match.turn === 0;
      const side = mine ? me : rival;
      const aim = planShotNow(rivalContext(match, stage, side, mine ? seed + 1000 : seed));
      if (mine) moves.push(aim);
      match = playShot(match, stage, side.shooter, aim).state;
    }
    if (winnerOf(match) === 0) {
      winning = { seed, moves };
      return;
    }
  }
  assert.fail("no winning game found");
});

/** Issues a ticket, then fixes its seed so the recorded moves fit. */
async function ticketed(memory: ReturnType<typeof memoryStore>, seed: number, impossible = false) {
  await startRanked(memory.store, "u1", { impossible }, 0);
  memory.tickets.set("u1", { seed, impossible, issuedAt: 0 });
}

test("a genuine win is recorded once, with a cleaned name from the database", async () => {
  const memory = memoryStore();
  await ticketed(memory, winning.seed);
  const body = { shooter: "bening", moves: winning.moves, name: "Palsu" };
  assert.deepEqual(await submitRanked(memory.store, "u1", body, MIN_MATCH_MS * 2), { recorded: true });
  const entry = memory.entries.get("u1")!;
  assert.equal(entry.name, "Budi script");
  assert.equal(entry.lastDefeated, "Rudi Kaluang");
  assert.equal(entry.impossible, false);
  await assert.rejects(submitRanked(memory.store, "u1", body, MIN_MATCH_MS * 2), /tidak terdaftar/);
});

test("the replay matches the game that was played", () => {
  assert.equal(winnerOf(replayChallenge(SETUP, winning.seed, "bening", winning.moves)!), 0);
  assert.equal(replayChallenge(SETUP, winning.seed, "bening", winning.moves.slice(0, -1)), null);
  assert.equal(replayChallenge(SETUP, winning.seed, "bening", [...winning.moves, null]), null);
});

test("claims without the play are refused", async () => {
  const memory = memoryStore();
  await ticketed(memory, winning.seed);
  const idle = { shooter: "bening", moves: Array(8).fill(null) };
  assert.deepEqual(await submitRanked(memory.store, "u1", idle, MIN_MATCH_MS * 2), { recorded: false });
  assert.equal(memory.entries.size, 0);

  // No ticket, bad shapes, too fast, too late.
  await assert.rejects(submitRanked(memory.store, "u2", idle, 1e6), /tidak terdaftar/);
  await assert.rejects(submitRanked(memory.store, "u1", { shooter: "laser", moves: [null] }, 1e6), /tidak lengkap/);
  await assert.rejects(submitRanked(memory.store, "u1", { shooter: "bening", moves: [{ angle: "x" }] }, 1e6), /tidak sah/);
  await ticketed(memory, winning.seed);
  await assert.rejects(submitRanked(memory.store, "u1", idle, 100), /terlalu singkat/);
  await ticketed(memory, winning.seed);
  await assert.rejects(submitRanked(memory.store, "u1", idle, TICKET_LIFETIME_MS + 1), /kedaluwarsa/);
});
