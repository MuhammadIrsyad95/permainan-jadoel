/** Lobby behaviour shared by every game: codes, seats, readiness, reconnection. */
import { ErrorCode, matchMaker, Room, ServerError, type Client } from "@colyseus/core";
import { randomInt } from "node:crypto";
import {
  CODE_LENGTH,
  cleanProfile,
  type JoinOptions,
  type OnlineGame,
  type RoomInfo,
  type RoomPlayer,
  type RoomStage,
} from "../../../src/shared/protocol";
import { authRequired, verifyPlayer } from "../firebase";
import type { Participant } from "../results";

/** No 0/O or 1/I, so codes can be read out loud. */
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const RECONNECT_SECONDS = Number(process.env.RECONNECT_SECONDS ?? 45);

export abstract class GameRoom extends Room {
  protected abstract readonly game: OnlineGame;
  protected abstract readonly minPlayers: number;
  protected stage: RoomStage = "lobby";
  private isPrivateRoom = false;
  /** Keyed by sessionId. */
  protected players = new Map<string, RoomPlayer>();

  /** Verified Firebase UIDs by sessionId. Kept out of RoomInfo, which is broadcast. */
  private uids = new Map<string, string>();

  maxMessagesPerSecond = 60;

  /** Runs before a seat is reserved. A UID sent by the client is never read; only a verified token counts. */
  static async onAuth(token: string | undefined) {
    if (!authRequired()) return true;
    const uid = await verifyPlayer(token);
    if (!uid) throw new ServerError(ErrorCode.AUTH_FAILED, "auth_required");
    return { uid };
  }

  async onCreate(options: Partial<JoinOptions> = {}) {
    this.roomId = await uniqueCode();
    this.isPrivateRoom = options.private === true;
    if (this.isPrivateRoom) await this.setPrivate(true);

    this.onMessage("sync", (client) => this.sendEverything(client));
    this.onMessage("ready", (client, message) => {
      const player = this.players.get(client.sessionId);
      if (!player || this.stage === "playing") return;
      player.ready = (message as { ready?: unknown } | undefined)?.ready === true;
      this.publishRoom();
      this.onReadyChanged();
    });
    this.setup();
  }

  onJoin(client: Client, options: Partial<JoinOptions> = {}, auth?: { uid?: string }) {
    if (auth?.uid) this.uids.set(client.sessionId, auth.uid);
    const taken = new Set([...this.players.values()].map((p) => p.seat));
    let seat = 0;
    while (taken.has(seat)) seat++;
    this.players.set(client.sessionId, {
      ...cleanProfile(options.profile),
      seat,
      ready: false,
      connected: true,
      host: this.players.size === 0,
      wins: 0,
    });
    if (this.stage === "over") this.stage = "lobby";
    this.publishRoom();
  }

  onDrop(client: Client) {
    const player = this.players.get(client.sessionId);
    if (!player) return;
    player.connected = false;
    // Rejects when the player does not return in time; onLeave then cleans up.
    this.allowReconnection(client, RECONNECT_SECONDS).catch(() => {});
    this.publishRoom();
    this.onConnectionChanged();
  }

  onReconnect(client: Client) {
    const player = this.players.get(client.sessionId);
    if (!player) return;
    player.connected = true;
    this.publishRoom();
    this.onConnectionChanged();
    this.sendEverything(client);
  }

  onLeave(client: Client) {
    const player = this.players.get(client.sessionId);
    if (!player) return;
    const participant = this.participant(client.sessionId);
    this.players.delete(client.sessionId);
    this.uids.delete(client.sessionId);
    const next = this.players.values().next().value;
    if (player.host && next) next.host = true;
    this.onPlayerGone(player, participant);
    this.publishRoom();
  }

  private participant(sessionId: string): Participant | null {
    const player = this.players.get(sessionId);
    const uid = this.uids.get(sessionId);
    if (!player || !uid) return null;
    const { seat, name, look, shooter } = player;
    return { seat, uid, profile: { name, look, shooter } };
  }

  /** Everyone with a verified account, snapshotted so leavers can still be scored. */
  protected participants(): Participant[] {
    return [...this.players.keys()].map((id) => this.participant(id)).filter((p) => p !== null);
  }

  protected playerAt(seat: number) {
    return [...this.players.values()].find((p) => p.seat === seat);
  }

  protected seatOf(client: Client) {
    return this.players.get(client.sessionId)?.seat;
  }

  protected everyoneConnected() {
    return [...this.players.values()].every((p) => p.connected);
  }

  protected roomInfo(): RoomInfo {
    return {
      code: this.roomId,
      game: this.game,
      private: this.isPrivateRoom,
      stage: this.stage,
      maxPlayers: this.maxClients,
      minPlayers: this.minPlayers,
      players: [...this.players.values()].sort((a, b) => a.seat - b.seat),
    };
  }

  protected publishRoom() {
    this.broadcast("room", this.roomInfo());
  }

  private sendEverything(client: Client) {
    client.send("you", { seat: this.seatOf(client) });
    client.send("room", this.roomInfo());
    this.sendGame(client);
  }

  /** Register game-specific messages. */
  protected abstract setup(): void;
  protected abstract sendGame(client: Client): void;
  protected abstract onPlayerGone(player: RoomPlayer, participant: Participant | null): void;
  protected onReadyChanged(): void {}
  protected onConnectionChanged(): void {}
}

async function uniqueCode(): Promise<string> {
  for (;;) {
    const code = Array.from({ length: CODE_LENGTH }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
    if ((await matchMaker.query({ roomId: code })).length === 0) return code;
  }
}
