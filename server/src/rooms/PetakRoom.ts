import type { Client } from "@colyseus/core";
import { PETAK_RULES, PetakRound, type PetakEvent } from "../../../src/shared/petak/game";
import { parseMove, type PetakRoundMessage, type RoomPlayer } from "../../../src/shared/protocol";
import { distinctAccounts, recordResults, type Participant } from "../results";
import { GameRoom } from "./GameRoom";

const TICK_MS = 1000 / 30;
const timing = {
  hideMs: Number(process.env.PETAK_HIDE_SECONDS ?? PETAK_RULES.hideMs / 1000) * 1000,
  seekMs: Number(process.env.PETAK_SEEK_SECONDS ?? PETAK_RULES.seekMs / 1000) * 1000,
};

export class PetakRoom extends GameRoom {
  protected readonly game = "petak" as const;
  protected readonly minPlayers = 2;
  maxClients = 8;

  private current: PetakRound | null = null;
  private round = 0;
  private note = "";
  private scores = new Map<number, number>();
  private lastSeeker = -1;
  private ticks = 0;
  private entrants: Participant[] = [];
  private counted = false;

  protected setup() {
    this.onMessage("start", (client) => {
      const player = this.players.get(client.sessionId);
      const connected = [...this.players.values()].filter((p) => p.connected).length;
      if (player?.host && this.stage !== "playing" && connected >= this.minPlayers) this.startRound();
    });

    this.onMessage("move", (client, message) => {
      const input = parseMove(message);
      const seat = this.seatOf(client);
      if (input && seat !== undefined) this.current?.setInput(seat, input);
    });

    this.onMessage("tag", (client) => {
      const seat = this.seatOf(client);
      if (seat !== undefined && this.current) this.handle(this.current.tag(seat));
    });

    this.setSimulationInterval((delta) => this.tick(delta), TICK_MS);
  }

  private startRound() {
    void this.lock();
    const seats = [...this.players.values()].map((p) => p.seat).sort((a, b) => a - b);
    // Everyone takes a turn as the seeker.
    const seeker =
      this.round === 0 ? seats[Math.floor(Math.random() * seats.length)] : (seats.find((s) => s > this.lastSeeker) ?? seats[0]);
    this.lastSeeker = seeker;
    this.round++;
    this.current = new PetakRound(seats, seeker, this.scores, timing);
    this.stage = "playing";
    this.entrants = this.participants();
    this.counted = this.entrants.length === seats.length && distinctAccounts(this.entrants);
    this.note = `${this.playerAt(seeker)?.name} jaga. Cepat sembunyi!`;
    for (const player of this.players.values()) player.ready = false;
    this.publishRoom();
    this.publishRound();
    this.publishSnapshots();
  }

  private tick(delta: number) {
    if (!this.current || this.stage !== "playing") return;
    this.handle(this.current.step(Math.min(delta, 100)));
    // 15 position updates a second.
    if (++this.ticks % 2 === 0) this.publishSnapshots();
  }

  private handle(events: PetakEvent[]) {
    if (events.length === 0 || !this.current) return;
    for (const event of events) {
      if (event.type === "phase") {
        if (event.phase === "seeking") this.note = "Siap atau tidak, dicari!";
        else this.endRound();
      } else {
        const name = this.playerAt(event.seat)?.name;
        this.note = event.type === "found" ? `${name} ketemu!` : `${name} selamat: HONG!`;
      }
    }
    this.publishRound();
    this.publishSnapshots();
  }

  private endRound() {
    if (!this.current) return;
    this.stage = "over";
    this.note = "Ronde selesai!";
    for (const actor of this.current.actors.values()) this.scores.set(actor.seat, actor.score);
    this.saveResults();
    void this.unlock();
    this.publishRoom();
  }

  /** Hiders win by not being found; the seeker wins by finding every one of them. */
  private saveResults() {
    const round = this.current;
    const entrants = this.entrants;
    this.entrants = [];
    // Without the seeker the round proves nothing for those who stayed.
    if (!this.counted || !round?.seeker) return;
    const hiders = [...round.actors.values()].filter((a) => a.role === "hider");
    if (hiders.length === 0) return;
    const allFound = hiders.every((h) => h.status === "found");
    void recordResults(
      entrants.flatMap((player) => {
        const actor = round.actors.get(player.seat);
        if (!actor) return [];
        const won = actor.role === "seeker" ? allFound : actor.status !== "found";
        return [{ player, outcome: won ? ("win" as const) : ("loss" as const) }];
      }),
    );
  }

  protected onPlayerGone(player: RoomPlayer, participant: Participant | null) {
    this.scores.delete(player.seat);
    if (this.current && this.stage === "playing") {
      // Walking out of a round counts as a loss, so it cannot be used to dodge one.
      this.entrants = this.entrants.filter((e) => e.seat !== player.seat);
      if (this.counted && participant) void recordResults([{ player: participant, outcome: "loss" }]);
      this.note = `${player.name} keluar.`;
      this.handle(this.current.remove(player.seat));
      this.publishRound();
    } else this.current?.actors.delete(player.seat);
    if (this.stage !== "playing") void this.unlock();
  }

  protected onConnectionChanged() {
    // A dropped player stops where they are.
    for (const player of this.players.values()) {
      if (!player.connected) this.current?.setInput(player.seat, { x: 0, z: 0 });
    }
  }

  private roundMessage(): PetakRoundMessage {
    const round = this.current;
    return {
      phase: round?.phase ?? "lobby",
      msLeft: round?.msLeft ?? 0,
      round: this.round,
      players: round?.playerStates() ?? [],
      note: this.note,
    };
  }

  private publishRound() {
    this.broadcast("petak", this.roundMessage());
  }

  private publishSnapshots() {
    if (!this.current) return;
    for (const client of this.clients) {
      const seat = this.seatOf(client);
      if (seat !== undefined) client.send("positions", { players: this.current.visibleTo(seat) });
    }
  }

  protected sendGame(client: Client) {
    if (!this.current || this.stage === "lobby") return;
    client.send("petak", this.roundMessage());
    const seat = this.seatOf(client);
    if (seat !== undefined) client.send("positions", { players: this.current.visibleTo(seat) });
  }
}
