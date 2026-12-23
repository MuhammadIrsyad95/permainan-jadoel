/**
 * Real clients, real game server, Firebase Emulator Suite.
 * Run with `npm run test:firebase` (needs Java 21).
 */
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { Client, type Room } from "@colyseus/sdk";
import { deleteApp, initializeApp, type FirebaseApp } from "firebase/app";
import { connectAuthEmulator, getAuth, signInAnonymously, signOut } from "firebase/auth";
import * as db from "firebase/database";
import type { KelerengMatchMessage, PetakRoundMessage, RoomInfo } from "../../src/shared/protocol";
import type { StoredStats } from "../../src/shared/stats";

assert.ok(process.env.FIREBASE_AUTH_EMULATOR_HOST && process.env.FIREBASE_DATABASE_EMULATOR_HOST, "run through the emulators");

const PROJECT = "demo-jadoel";
const DATABASE_URL = `https://${PROJECT}-default-rtdb.firebaseio.com`;
process.env.FIREBASE_PROJECT_ID = PROJECT;
process.env.FIREBASE_DATABASE_URL = DATABASE_URL;
process.env.RECONNECT_SECONDS = "2";
process.env.PETAK_HIDE_SECONDS = "1";
process.env.PETAK_SEEK_SECONDS = "3";

const PORT = 2597;
let server: { gracefullyShutdown(exit: boolean): Promise<void> };
const apps: FirebaseApp[] = [];

before(async () => {
  const { startServer } = await import("../../server/src/app");
  server = await startServer(PORT);
});
after(async () => {
  await server.gracefullyShutdown(false);
  const { closeFirebase } = await import("../../server/src/firebase");
  await closeFirebase();
  // Signing out stops the SDK's token refresh timers, which deleteApp leaves running.
  await Promise.all(apps.map((app) => signOut(getAuth(app)).then(() => deleteApp(app))));
});

const look = { outfit: "kaos", hair: "poni", hat: "topi", skin: "#d99a6c" };
const profile = (name: string) => ({ name, shooter: "bening", look });

/** A guest signed in exactly as the browser does it. */
async function guest(name: string) {
  const app = initializeApp({ apiKey: "demo-key", projectId: PROJECT, databaseURL: DATABASE_URL }, `guest-${apps.length}`);
  apps.push(app);
  const auth = getAuth(app);
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  const database = db.getDatabase(app);
  db.connectDatabaseEmulator(database, "127.0.0.1", 9000);
  const { user } = await signInAnonymously(auth);
  const client = new Client(`ws://localhost:${PORT}`);
  client.auth.token = await user.getIdToken();
  const stats = async () => (await db.get(db.ref(database, `leaderboard/${user.uid}`))).val() as StoredStats | null;
  return { name, uid: user.uid, client, database, stats };
}
type Guest = Awaited<ReturnType<typeof guest>>;

function track(room: Room) {
  const seen: Record<string, unknown> = {};
  room.onMessage("*", (type, message) => (seen[String(type)] = message));
  room.send("sync");
  return {
    room,
    get info() { return seen.room as RoomInfo | undefined; },
    get match() { return seen.match as KelerengMatchMessage | undefined; },
    get petak() { return seen.petak as PetakRoundMessage | undefined; },
    get seat() { return (seen.you as { seat: number } | undefined)?.seat; },
  };
}

async function until(check: () => unknown, label: string, ms = 20000) {
  const end = Date.now() + ms;
  while (!(await check())) {
    if (Date.now() > end) throw new Error(`timed out waiting for ${label}`);
    await new Promise((r) => setTimeout(r, 50));
  }
}
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function kelerengMatch(a: Guest, b: Guest, extra: object = {}) {
  const host = track(await a.client.create("kelereng", { private: true, profile: profile(a.name) }));
  const other = track(await b.client.joinById(host.room.roomId, { profile: profile(b.name), ...extra }));
  host.room.send("ready", { ready: true });
  other.room.send("ready", { ready: true });
  await until(() => host.match && other.match, "match start");
  return { host, other };
}

const aim = { angle: 0, radius: 4.3, offset: 0, power: 0.7 };

async function shootOnce(players: ReturnType<typeof track>[]) {
  const shooter = players.find((p) => p.seat === p.match!.match.turn)!;
  shooter.room.send("shoot", aim);
  await until(() => players[0].match!.match.shotsTaken === 1, "shot result");
}

test("two guests get different UIDs; a forfeit after play is recorded for the right accounts", async () => {
  const [a, b, victim] = [await guest("Ani"), await guest("Budi"), await guest("Korban")];
  assert.notEqual(a.uid, b.uid);
  // Budi claims to be someone else; only the verified token may count.
  const { host, other } = await kelerengMatch(a, b, { uid: victim.uid });
  await shootOnce([host, other]);
  await other.room.leave();
  await until(async () => (await a.stats())?.matches === 1 && (await b.stats())?.matches === 1, "results");

  assert.deepEqual([(await a.stats())!.wins, (await a.stats())!.losses, (await a.stats())!.winRate], [1, 0, 1]);
  assert.deepEqual([(await b.stats())!.wins, (await b.stats())!.losses], [0, 1]);
  assert.equal((await a.stats())!.nickname, "Ani");
  assert.equal(await victim.stats(), null, "the claimed UID gained nothing");
  await host.room.leave();
});

test("public matchmaking and reconnect work with accounts", async () => {
  const [a, b] = [await guest("Cici"), await guest("Dedi")];
  const host = track(await a.client.joinOrCreate("kelereng", { profile: profile("Cici") }));
  const other = track(await b.client.joinOrCreate("kelereng", { profile: profile("Dedi") }));
  assert.equal(host.room.roomId, other.room.roomId);
  host.room.send("ready", { ready: true });
  other.room.send("ready", { ready: true });
  await until(() => host.match && other.match, "match start");
  await shootOnce([host, other]);

  other.room.reconnection.enabled = false;
  const token = other.room.reconnectionToken;
  const { seat } = other;
  await other.room.leave(false);
  await until(() => host.info?.players.some((p) => !p.connected), "drop noticed");
  const back = track(await b.client.reconnect(token));
  await until(() => back.match && host.info?.players.every((p) => p.connected), "reconnected");
  assert.equal(back.seat, seat);
  assert.equal(await a.stats(), null, "a short drop is not a result");

  // The account is still attached to the seat after reconnecting.
  await back.room.leave();
  await until(async () => (await b.stats())?.losses === 1 && (await a.stats())?.wins === 1, "results");
  await host.room.leave();
});

test("leaving before anyone shoots, or playing against yourself, records nothing", async () => {
  const [a, b] = [await guest("Eka"), await guest("Fajar")];
  const first = await kelerengMatch(a, b);
  await first.other.room.leave();
  await until(() => first.host.match?.phase === "over", "forfeit");
  await first.host.room.leave();

  const self = await kelerengMatch(a, a);
  await shootOnce([self.host, self.other]);
  await self.other.room.leave();
  await until(() => self.host.match?.phase === "over", "forfeit");
  await self.host.room.leave();
  await pause(700);
  assert.equal(await a.stats(), null);
  assert.equal(await b.stats(), null);
});

test("petak umpet: the server scores each finished round", async () => {
  const guests = [await guest("Gita"), await guest("Hadi"), await guest("Indra")];
  const host = track(await guests[0].client.create("petak_umpet", { private: true, profile: profile("Gita") }));
  const all = [host];
  for (const g of guests.slice(1)) all.push(track(await g.client.joinById(host.room.roomId, { profile: profile(g.name) })));
  await until(() => host.info?.players.length === 3, "three players");
  host.room.send("start");
  await until(() => host.petak?.phase === "over", "round end", 12000);
  await until(async () => (await Promise.all(guests.map((g) => g.stats()))).every((s) => s?.matches === 1), "results");

  // Nobody moved or tagged: both hiders survived and the seeker found no one.
  for (const [index, g] of guests.entries()) {
    const role = host.petak!.players.find((p) => p.seat === all[index].seat)!.role;
    assert.equal((await g.stats())!.wins, role === "hider" ? 1 : 0, role);
    assert.equal((await g.stats())!.losses, role === "seeker" ? 1 : 0, role);
  }

  // Next round: the seeker walks out. Only that player is scored, with a loss.
  host.room.send("start");
  await until(() => host.petak?.phase === "hiding" && host.petak.round === 2, "round two");
  const seekerSeat = host.petak!.players.find((p) => p.role === "seeker")!.seat;
  const seeker = all.findIndex((p) => p.seat === seekerSeat);
  const before = await Promise.all(guests.map((g) => g.stats()));
  await all[seeker].room.leave();
  await until(async () => (await guests[seeker].stats())!.matches === 2, "leaver loss");
  assert.equal((await guests[seeker].stats())!.losses, before[seeker]!.losses + 1);
  await pause(700);
  for (const [index, g] of guests.entries()) if (index !== seeker) assert.equal((await g.stats())!.matches, 1);
  await Promise.all(all.filter((_, i) => i !== seeker).map((p) => p.room.leave()));
});

test("leaderboard is readable only through the bounded top query", async () => {
  const a = await guest("Joko");
  const node = db.ref(a.database, "leaderboard");
  const top = await db.get(db.query(node, db.orderByChild("wins"), db.limitToLast(50)));
  assert.ok(top.size >= 4, `entries: ${top.size}`);
  await assert.rejects(db.get(node), /permission/i);
  await assert.rejects(db.get(db.query(node, db.orderByChild("wins"), db.limitToLast(500))), /permission/i);
});

test("security rules: clients cannot write results or touch other players", async () => {
  const [a, b] = [await guest("Kiki"), await guest("Lala")];
  const denied = /permission_denied/i;
  const fake = { nickname: "Curang", look, matches: 999, wins: 999, losses: 0, winRate: 1, updatedAt: Date.now() };
  await assert.rejects(db.set(db.ref(a.database, `leaderboard/${a.uid}`), fake), denied);
  await assert.rejects(db.set(db.ref(a.database, `leaderboard/${a.uid}/wins`), 999), denied);
  await assert.rejects(db.set(db.ref(a.database, `leaderboard/${b.uid}`), fake), denied);

  const mine = db.ref(a.database, `users/${a.uid}`);
  const valid = { nickname: "Kiki", look, shooter: "bening", createdAt: db.serverTimestamp(), updatedAt: db.serverTimestamp() };
  await db.set(mine, valid);
  const created = (await db.get(mine)).val().createdAt as number;
  await db.update(mine, { nickname: "Kiki2", updatedAt: db.serverTimestamp() });
  assert.equal((await db.get(mine)).val().createdAt, created);

  await assert.rejects(db.update(mine, { createdAt: 1 }), denied);
  await assert.rejects(db.update(mine, { nickname: "x".repeat(15) }), denied);
  await assert.rejects(db.update(mine, { wins: 100 }), denied);
  await assert.rejects(db.set(db.ref(a.database, `users/${b.uid}`), valid), denied);
  await assert.rejects(db.get(db.ref(b.database, `users/${a.uid}`)), /permission/i);
  await assert.rejects(db.set(db.ref(a.database, "admin/secret"), 1), denied);

  await db.remove(mine);
  assert.equal((await db.get(mine)).exists(), false);
});

test("an unauthenticated visitor can read and write nothing", async () => {
  const app = initializeApp({ apiKey: "demo-key", projectId: PROJECT, databaseURL: DATABASE_URL }, "stranger");
  apps.push(app);
  const database = db.getDatabase(app);
  db.connectDatabaseEmulator(database, "127.0.0.1", 9000);
  const node = db.ref(database, "leaderboard");
  await assert.rejects(db.get(db.query(node, db.orderByChild("wins"), db.limitToLast(10))), /permission/i);
  await assert.rejects(db.set(db.ref(database, "users/x"), { nickname: "x" }), /permission/i);
});
