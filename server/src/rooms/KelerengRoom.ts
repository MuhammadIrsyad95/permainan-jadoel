import type { Client } from "@colyseus/core";
import { PHYSICS } from "../../../src/config/arena";
import { getShooter } from "../../../src/config/marbles";
import { createMatch, resolveTurn, type MatchState, type PlayerIndex, type ShotOutcome } from "../../../src/game/marble/rules";
import { parseAim, type BallsMessage, type KelerengMatchMessage, type RoomPlayer } from "../../../src/shared/protocol";
import { clampAim, shotFromAim } from "../../../src/shared/shot";
import { ShotSimulation } from "../kelereng/simulation";
import { distinctAccounts, recordResults, type Participant } from "../results";
import { GameRoom } from "./GameRoom";

const TURN_MS = Number(process.env.TURN_SECONDS ?? 30) * 1000;
/** Physics steps between position updates (120 Hz / 4 = 30 Hz). */
const STEPS_PER_UPDATE = 4;

export class KelerengRoom extends GameRoom {
  protected readonly game = "kelereng" as const;
  protected readonly minPlayers = 2;
  maxClients = 2;

  private match: MatchState = createMatch("versus");
  private phase: KelerengMatchMessage["phase"] = "aim";
  private round = 0;
  private turnMs = TURN_MS;
  private note = "";
  private forfeitBy: number | null = null;
  private simulation: ShotSimulation | null = null;
  private accumulator = 0;
  private steps = 0;
  private entrants: Participant[] = [];
  /** A match abandoned before anyone shot is not counted. */
  private shotFired = false;

  protected setup() {
    this.onMessage("aim", (client, message) => {
      const aim = parseAim(message);
      if (!aim || !this.isShooter(client)) return;
      this.broadcast("aim", { seat: this.match.turn, aim: clampAim(aim) }, { except: client });
    });

    this.onMessage("shoot", (client, message) => {
      const aim = parseAim(message);
      if (!aim || !this.isShooter(client) || !this.everyoneConnected()) return;
      const player = this.playerAt(this.match.turn);
      if (!player) return;
      const clamped = clampAim(aim);
      // Show the opponent exactly where the shot came from.
      this.broadcast("aim", { seat: this.match.turn, aim: clamped }, { except: client });
      this.simulation = new ShotSimulation(this.match.targets, getShooter(player.shooter), shotFromAim(clamped));
      this.accumulator = 0;
      this.steps = 0;
      this.phase = "rolling";
      this.shotFired = true;
      this.note = "";
      this.broadcast("sfx", { kind: "flick", strength: clamped.power });
      this.publishMatch();
    });

    this.setSimulationInterval((delta) => this.tick(delta), 1000 / 60);
  }

  onDispose() {
    this.simulation?.dispose();
  }

  private isShooter(client: Client) {
    return this.stage === "playing" && this.phase === "aim" && this.seatOf(client) === this.match.turn;
  }

  protected onReadyChanged() {
    const players = [...this.players.values()];
    if (players.length === 2 && players.every((p) => p.ready && p.connected)) this.startMatch();
  }

  private startMatch() {
    void this.lock();
    this.stage = "playing";
    this.match = createMatch("versus");
    // Alternate who goes first between rematches.
    this.match.turn = (this.round % 2) as PlayerIndex;
    this.round++;
    this.phase = "aim";
    this.turnMs = TURN_MS;
    this.forfeitBy = null;
    this.note = "Pertandingan dimulai!";
    this.entrants = this.participants();
    this.shotFired = false;
    for (const player of this.players.values()) player.ready = false;
    this.publishRoom();
    this.publishMatch();
  }

  private tick(delta: number) {
    if (this.stage !== "playing") return;

    if (this.phase === "rolling" && this.simulation) {
      this.accumulator += Math.min(delta, 100) / 1000;
      while (this.accumulator >= PHYSICS.timeStep && !this.simulation.done) {
        this.accumulator -= PHYSICS.timeStep;
        const events = this.simulation.step();
        for (const strength of events.clacks) this.broadcast("sfx", { kind: "clack", strength });
        if (events.knocked > 0) this.broadcast("sfx", { kind: "score", strength: 1 });
        if (++this.steps % STEPS_PER_UPDATE === 0) this.publishBalls();
      }
      if (this.simulation.done) this.finishShot();
      return;
    }

    // The shot clock waits while someone is reconnecting.
    if (this.phase === "aim" && this.everyoneConnected()) {
      this.turnMs -= delta;
      if (this.turnMs <= 0) this.applyOutcome({ knockedIds: [], shooterStayedInside: false }, "Waktu habis!");
    }
  }

  private publishBalls() {
    const sim = this.simulation;
    if (!sim) return;
    const round = (n: number) => Math.round(n * 1000) / 1000;
    const shooter = sim.shooter.body.translation();
    const message: BallsMessage = {
      shooter: { seat: this.match.turn, x: round(shooter.x), y: round(shooter.y), z: round(shooter.z) },
      targets: [...sim.targets].map(([id, ball]) => {
        const p = ball.body.translation();
        return [id, round(p.x), round(p.y), round(p.z)];
      }),
    };
    this.broadcast("balls", message);
  }

  private finishShot() {
    const sim = this.simulation;
    if (!sim) return;
    this.publishBalls();
    // Remember where every marble came to rest.
    this.match = {
      ...this.match,
      targets: this.match.targets.map((target) => {
        const p = sim.targets.get(target.id)?.body.translation();
        return p ? { ...target, x: p.x, z: p.z } : target;
      }),
    };
    const outcome = sim.outcome();
    sim.dispose();
    this.simulation = null;
    this.applyOutcome(outcome);
  }

  private applyOutcome(outcome: ShotOutcome, reason = "") {
    const shooter = this.playerAt(this.match.turn)?.name ?? "Pemain";
    const { state, gained, goAgain } = resolveTurn(this.match, outcome);
    this.match = state;
    this.phase = state.over ? "over" : "aim";
    this.turnMs = TURN_MS;
    this.note = reason || (gained > 0 ? `${shooter} dapat +${gained} poin!${goAgain ? " Sentil lagi!" : ""}` : `${shooter} meleset!`);

    if (state.over) {
      this.stage = "over";
      const [a, b] = state.players;
      if (a.score !== b.score) {
        const winner = this.playerAt(a.score > b.score ? 0 : 1);
        if (winner) winner.wins++;
      }
      this.saveResult(a.score === b.score ? null : a.score > b.score ? 0 : 1);
      this.publishRoom();
    }
    this.publishMatch();
  }

  protected onPlayerGone(player: RoomPlayer) {
    void this.unlock();
    if (this.stage === "playing") {
      this.simulation?.dispose();
      this.simulation = null;
      this.stage = "over";
      this.phase = "over";
      this.forfeitBy = player.seat;
      this.match = { ...this.match, over: true };
      this.note = `${player.name} keluar.`;
      const winner = this.players.values().next().value;
      if (winner) winner.wins++;
      this.saveResult(player.seat === 0 ? 1 : 0);
      this.publishMatch();
    }
    for (const other of this.players.values()) other.ready = false;
  }

  /** `winner` is a seat decided by this server's simulation; null is a draw. */
  private saveResult(winner: number | null) {
    const entrants = this.entrants;
    this.entrants = [];
    if (!this.shotFired || entrants.length !== 2 || !distinctAccounts(entrants)) return;
    void recordResults(
      entrants.map((player) => ({ player, outcome: winner === null ? "draw" : player.seat === winner ? "win" : "loss" })),
    );
  }

  protected onConnectionChanged() {
    if (this.stage !== "playing") return;
    const missing = [...this.players.values()].find((p) => !p.connected);
    this.note = missing ? `Menunggu ${missing.name} tersambung lagi…` : "Tersambung kembali.";
    this.publishMatch();
  }

  private matchMessage(): KelerengMatchMessage {
    return {
      match: this.match,
      phase: this.phase,
      turnMs: this.phase === "aim" && this.everyoneConnected() ? this.turnMs : 0,
      round: this.round,
      note: this.note,
      forfeitBy: this.forfeitBy,
    };
  }

  private publishMatch() {
    this.broadcast("match", this.matchMessage());
  }

  protected sendGame(client: Client) {
    if (this.round > 0 && this.stage !== "lobby") client.send("match", this.matchMessage());
  }
}
