/** One round of Petak Umpet. Pure and deterministic; the server owns an instance. */
import type { PetakInput, PetakPlayerState, PetakVisiblePlayer } from "../protocol";
import { PETAK_MAP } from "./map";
import { hasLineOfSight, stepMovement, type Point } from "./movement";

export const PETAK_RULES = {
  hideMs: 20_000,
  seekMs: 120_000,
  seekerSpeed: 4.6,
  hiderSpeed: 4.2,
  /** How far the seeker can see at all. */
  sightRange: 15,
  /** "Ketemu!" reaches this far, inside a cone in front of the seeker. */
  tagRange: 6,
  tagHalfAngle: Math.PI / 3,
  /** Right next to the seeker counts in any direction. */
  tagCloseRange: 1.6,
  tagCooldownMs: 900,
  points: { find: 2, safe: 3, survive: 2 },
} as const;

export interface PetakActor extends PetakPlayerState {
  x: number;
  z: number;
  heading: number;
  moving: boolean;
  input: PetakInput;
  cooldownMs: number;
}

export type PetakEvent = { type: "safe" | "found"; seat: number } | { type: "phase"; phase: "seeking" | "over" };

export class PetakRound {
  phase: "hiding" | "seeking" | "over" = "hiding";
  msLeft: number;
  readonly actors = new Map<number, PetakActor>();
  private hideMs: number;
  private seekMs: number;

  constructor(
    seats: number[],
    seekerSeat: number,
    scores: Map<number, number> = new Map(),
    timing: { hideMs: number; seekMs: number } = PETAK_RULES,
  ) {
    this.hideMs = timing.hideMs;
    this.seekMs = timing.seekMs;
    this.msLeft = this.hideMs;
    let hiderIndex = 0;
    const hiders = seats.length - 1;
    for (const seat of seats) {
      const seeker = seat === seekerSeat;
      const a = seeker ? 0 : (hiderIndex++ / Math.max(1, hiders)) * Math.PI * 2;
      this.actors.set(seat, {
        seat,
        role: seeker ? "seeker" : "hider",
        status: "playing",
        score: scores.get(seat) ?? 0,
        x: seeker ? 0 : Math.sin(a) * 2.4,
        z: seeker ? 0.8 : Math.cos(a) * 2.4,
        heading: a,
        moving: false,
        input: { x: 0, z: 0 },
        cooldownMs: 0,
      });
    }
  }

  get seeker(): PetakActor | undefined {
    return [...this.actors.values()].find((a) => a.role === "seeker");
  }

  canMove(actor: PetakActor) {
    if (this.phase === "over" || actor.status !== "playing") return false;
    // The seeker counts with eyes closed while others hide.
    return !(actor.role === "seeker" && this.phase === "hiding");
  }

  setInput(seat: number, input: PetakInput) {
    const actor = this.actors.get(seat);
    if (actor) actor.input = input;
  }

  step(dtMs: number): PetakEvent[] {
    const events: PetakEvent[] = [];
    if (this.phase === "over") return events;
    const dt = dtMs / 1000;

    for (const actor of this.actors.values()) {
      actor.cooldownMs = Math.max(0, actor.cooldownMs - dtMs);
      const input = this.canMove(actor) ? actor.input : { x: 0, z: 0 };
      actor.moving = Math.hypot(input.x, input.z) > 0.1;
      if (!actor.moving) continue;
      const speed = actor.role === "seeker" ? PETAK_RULES.seekerSpeed : PETAK_RULES.hiderSpeed;
      const next = stepMovement(actor, input, speed, dt);
      actor.x = next.x;
      actor.z = next.z;
      actor.heading = Math.atan2(input.x, input.z);

      if (this.phase === "seeking" && actor.role === "hider" && Math.hypot(actor.x, actor.z) <= PETAK_MAP.baseRadius) {
        actor.status = "safe";
        actor.moving = false;
        actor.score += PETAK_RULES.points.safe;
        events.push({ type: "safe", seat: actor.seat });
      }
    }

    this.msLeft -= dtMs;
    if (this.phase === "hiding" && this.msLeft <= 0) {
      this.phase = "seeking";
      this.msLeft = this.seekMs;
      events.push({ type: "phase", phase: "seeking" });
    }
    events.push(...this.checkEnd());
    return events;
  }

  /** The seeker calls out "Ketemu!". */
  tag(seat: number): PetakEvent[] {
    const seeker = this.actors.get(seat);
    if (!seeker || seeker.role !== "seeker" || this.phase !== "seeking" || seeker.cooldownMs > 0) return [];
    seeker.cooldownMs = PETAK_RULES.tagCooldownMs;

    const events: PetakEvent[] = [];
    for (const hider of this.actors.values()) {
      if (hider.role !== "hider" || hider.status !== "playing" || !this.inTagReach(seeker, hider)) continue;
      hider.status = "found";
      hider.moving = false;
      // Found players wait beside the base.
      hider.x = -1.8 + (hider.seat % 8) * 0.5;
      hider.z = -1.9;
      hider.heading = 0;
      seeker.score += PETAK_RULES.points.find;
      events.push({ type: "found", seat: hider.seat });
    }
    events.push(...this.checkEnd());
    return events;
  }

  private inTagReach(seeker: PetakActor, hider: Point) {
    const dx = hider.x - seeker.x;
    const dz = hider.z - seeker.z;
    const distance = Math.hypot(dx, dz);
    if (distance > PETAK_RULES.tagRange || !hasLineOfSight(seeker, hider)) return false;
    if (distance <= PETAK_RULES.tagCloseRange) return true;
    const off = Math.atan2(dx, dz) - seeker.heading;
    return Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) <= PETAK_RULES.tagHalfAngle;
  }

  /** A player left for good. */
  remove(seat: number): PetakEvent[] {
    const actor = this.actors.get(seat);
    if (!actor) return [];
    this.actors.delete(seat);
    if (this.phase === "over") return [];
    if (actor.role === "seeker") return this.finish(false);
    return this.checkEnd();
  }

  private checkEnd(): PetakEvent[] {
    if (this.phase === "over") return [];
    const hiders = [...this.actors.values()].filter((a) => a.role === "hider");
    if (hiders.every((h) => h.status !== "playing")) return this.finish(false);
    if (this.phase === "seeking" && this.msLeft <= 0) return this.finish(true);
    return [];
  }

  private finish(timeUp: boolean): PetakEvent[] {
    if (timeUp) {
      for (const actor of this.actors.values()) {
        if (actor.role === "hider" && actor.status === "playing") actor.score += PETAK_RULES.points.survive;
      }
    }
    this.phase = "over";
    this.msLeft = 0;
    return [{ type: "phase", phase: "over" }];
  }

  /**
   * What one player is allowed to know. A seeker is never sent the position of a
   * hider they cannot see, so a modified client gains nothing.
   */
  visibleTo(seat: number): PetakVisiblePlayer[] {
    const viewer = this.actors.get(seat);
    const result: PetakVisiblePlayer[] = [];
    for (const actor of this.actors.values()) {
      const hidden =
        viewer?.role === "seeker" &&
        this.phase !== "over" &&
        actor.role === "hider" &&
        actor.status === "playing" &&
        (this.phase === "hiding" ||
          Math.hypot(actor.x - viewer.x, actor.z - viewer.z) > PETAK_RULES.sightRange ||
          !hasLineOfSight(viewer, actor));
      if (hidden) continue;
      const round = (n: number) => Math.round(n * 100) / 100;
      result.push({ seat: actor.seat, x: round(actor.x), z: round(actor.z), heading: round(actor.heading), moving: actor.moving });
    }
    return result;
  }

  playerStates(): PetakPlayerState[] {
    return [...this.actors.values()].map(({ seat, role, status, score }) => ({ seat, role, status, score }));
  }
}
