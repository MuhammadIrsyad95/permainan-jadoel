/** A real Colyseus server with real SDK clients talking over WebSocket. */
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { Client, type Room } from "@colyseus/sdk";
import type { KelerengMatchMessage, PetakRoundMessage, PetakSnapshot, RoomInfo } from "../../src/shared/protocol";

process.env.RECONNECT_SECONDS = "2";
process.env.PETAK_HIDE_SECONDS = "1";
process.env.PETAK_SEEK_SECONDS = "3";

const PORT = 2599;
let server: { gracefullyShutdown(exit: boolean): Promise<void> };

before(async () => {
  const { startServer } = await import("../../server/src/app");
  server = await startServer(PORT);
});
after(() => server.gracefullyShutdown(false));

const profile = (name: string) => ({ name, shooter: "bening", look: { outfit: "kaos", hair: "poni", hat: "topi", skin: "#d99a6c" } });

/** Records the latest message of each type. */
function track(room: Room) {
  const seen: Record<string, unknown> = {};
  room.onMessage("*", (type, message) => (seen[String(type)] = message));
  room.send("sync");
  return {
    room,
    get info() { return seen.room as RoomInfo | undefined; },
    get match() { return seen.match as KelerengMatchMessage | undefined; },
    get petak() { return seen.petak as PetakRoundMessage | undefined; },
    get positions() { return seen.positions as PetakSnapshot | undefined; },
    get balls() { return seen.balls; },
    get seat() { return (seen.you as { seat: number } | undefined)?.seat; },
  };
}

async function until(check: () => unknown, label: string, ms = 15000) {
  const end = Date.now() + ms;
  while (!check()) {
    if (Date.now() > end) throw new Error(`timed out waiting for ${label}`);
    await new Promise((r) => setTimeout(r, 25));
  }
}

const connect = () => new Client(`ws://localhost:${PORT}`);

async function kelerengPair() {
  const host = track(await connect().create("kelereng", { private: true, profile: profile("Ani") }));
  const guest = track(await connect().joinById(host.room.roomId, { profile: profile("<b>Budi</b>") }));
  host.room.send("ready", { ready: true });
  guest.room.send("ready", { ready: true });
  await until(() => host.match && guest.match, "match start");
  return { host, guest };
}

test("private room: code join, sanitised names, third player refused", async () => {
  const { host, guest } = await kelerengPair();
  assert.match(host.room.roomId, /^[A-HJ-NP-Z2-9]{6}$/);
  assert.deepEqual(host.info?.players.map((p) => p.name), ["Ani", "bBudib"]);
  assert.equal(host.info?.private, true);
  await assert.rejects(connect().joinById(host.room.roomId, { profile: profile("Cici") }));
  await host.room.leave();
  await guest.room.leave();
});

test("public matchmaking pairs two players and skips private rooms", async () => {
  const hidden = await connect().create("kelereng", { private: true, profile: profile("P") });
  const a = await connect().joinOrCreate("kelereng", { profile: profile("A") });
  const b = await connect().joinOrCreate("kelereng", { profile: profile("B") });
  assert.equal(a.roomId, b.roomId);
  assert.notEqual(a.roomId, hidden.roomId);
  await Promise.all([hidden.leave(), a.leave(), b.leave()]);
});

test("the server owns the shot: turns, validation and identical results", async () => {
  const { host, guest } = await kelerengPair();
  const [shooter, other] = host.match!.match.turn === host.seat ? [host, guest] : [guest, host];
  const aim = { angle: 0, radius: 4.3, offset: 0, power: 0.7 };

  other.room.send("shoot", aim); // not their turn
  shooter.room.send("shoot", { angle: "x" }); // garbage
  await new Promise((r) => setTimeout(r, 300));
  assert.equal(host.match!.phase, "aim");
  assert.equal(host.match!.match.shotsTaken, 0);

  shooter.room.send("shoot", { ...aim, radius: 0, power: 99 }); // clamped, not trusted
  await until(() => host.match!.match.shotsTaken === 1 && guest.match!.match.shotsTaken === 1, "shot result");
  assert.ok(host.balls, "positions were streamed");
  assert.deepEqual(host.match!.match, guest.match!.match);
  await host.room.leave();
  await guest.room.leave();
});

test("a dropped player can reconnect to the same seat", async () => {
  const { host, guest } = await kelerengPair();
  const { seat } = guest;
  guest.room.reconnection.enabled = false;
  const token = guest.room.reconnectionToken;
  await guest.room.leave(false);
  await until(() => host.info?.players.some((p) => !p.connected), "drop noticed");

  const back = track(await connect().reconnect(token));
  await until(() => back.match && host.info?.players.every((p) => p.connected), "reconnected");
  assert.equal(back.seat, seat);
  await host.room.leave();
  await back.room.leave();
});

test("not coming back forfeits the match", async () => {
  const { host, guest } = await kelerengPair();
  guest.room.reconnection.enabled = false;
  await guest.room.leave(false);
  await until(() => host.match?.phase === "over", "forfeit", 8000);
  assert.equal(host.match!.forfeitBy, guest.seat);
  await host.room.leave();
});

test("petak umpet: roles, hidden positions stay private, round ends", async () => {
  const host = track(await connect().create("petak_umpet", { private: true, profile: profile("A") }));
  const others = [];
  for (const name of ["B", "C"]) others.push(track(await connect().joinById(host.room.roomId, { profile: profile(name) })));
  const all = [host, ...others];
  await until(() => host.info?.players.length === 3, "three players");

  others[0].room.send("start"); // only the host may start
  await new Promise((r) => setTimeout(r, 200));
  assert.equal(host.petak, undefined);

  host.room.send("start");
  await until(() => all.every((p) => p.petak && p.positions), "round start");
  const seekers = host.petak!.players.filter((p) => p.role === "seeker");
  assert.equal(seekers.length, 1);
  const seeker = all.find((p) => p.seat === seekers[0].seat)!;
  const hider = all.find((p) => p.seat !== seekers[0].seat)!;
  assert.deepEqual(seeker.positions!.players.map((p) => p.seat), [seeker.seat], "seeker sees no hider while counting");
  assert.equal(hider.positions!.players.length, 3);

  const before = hider.positions!.players.find((p) => p.seat === hider.seat)!;
  hider.room.send("move", { x: 50, z: 0 }); // normalised, so no speed hack
  await new Promise((r) => setTimeout(r, 500));
  hider.room.send("move", { x: 0, z: 0 });
  const moved = hider.positions!.players.find((p) => p.seat === hider.seat)!;
  assert.ok(moved.x > before.x && moved.x - before.x < 3.2, `moved ${moved.x - before.x}`);

  await until(() => host.petak!.phase === "over", "round end", 9000);
  await Promise.all(all.map((p) => p.room.leave()));
});
