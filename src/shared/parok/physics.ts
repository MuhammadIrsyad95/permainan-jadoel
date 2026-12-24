/**
 * One throw: a flat shard skimming the dirt and the cards it hits. A small
 * purpose-made simulation, because a stack of fifty paper-thin boxes jitters in a
 * general physics engine, and the claim rule needs exact flat positions.
 */
import { PAROK } from "../../config/parok";
import { mulberry32 } from "../rng";
import { heldCards, restack, type Card } from "./cards";

export interface Throw {
  /** 0 = straight at the box; positive turns right. */
  aim: number;
  /** 0..1 */
  power: number;
}

export const STEP = 1 / 120;

const GRAVITY = 9.8;
const GROUND_DRAG = 4.5;
const AIR_DRAG = 0.6;
const CARD_DRAG = 4.5;

/** Initial speed for a power setting. */
export const throwSpeed = (power: number) => 3.5 + Math.max(0, Math.min(1, power)) * 6.5;

export interface Puff {
  x: number;
  z: number;
  big: boolean;
}

export interface StepEvents {
  dust: Puff[];
  /** Cards that came down on the ground during this step. */
  landed: number;
  /** The kolok struck cards during this step; 0..1 loudness. */
  hit: number;
}

interface Motion {
  vx: number;
  vz: number;
  vy: number;
  spin: number;
  /** Where this card's fall ends. */
  floor: number;
}

export class ThrowSim {
  readonly cards: Card[];
  readonly kolok: { x: number; y: number; z: number; angle: number; tilt: number; vx: number; vy: number; vz: number };
  /** Turning per metre of travel, and the extra twist a knock gives it (rad/s). */
  private spinRate: number;
  private twist = 0;
  done = false;
  private time = 0;
  private random: () => number;
  private moving = new Map<number, Motion>();
  private struck = new Set<number>();
  private pile: Set<number>;
  private pileHit = false;

  /** `side` 1 throws from +z towards the box, -1 from the opposite line. */
  constructor(cards: readonly Card[], shot: Throw, seed: number, side: 1 | -1 = 1) {
    this.cards = cards.map((c) => ({ ...c }));
    this.random = mulberry32(seed);
    this.pile = heldCards(this.cards);
    const aim = Math.max(-PAROK.maxAim, Math.min(PAROK.maxAim, shot.aim));
    // No two throws of a child's hand leave quite alike.
    const heading = aim + this.signed() * 0.012;
    const speed = throwSpeed(shot.power) * (1 + this.signed() * 0.025);
    this.spinRate = 2.1 + this.random() * 1.3;
    this.kolok = {
      x: side * PAROK.release.x,
      y: PAROK.release.y,
      z: side * PAROK.throwDistance,
      angle: this.signed() * 0.4,
      tilt: 0,
      vx: side * Math.sin(heading) * speed,
      vy: 0.25 + this.random() * 0.2,
      vz: -side * Math.cos(heading) * speed,
    };
  }

  private signed() {
    return this.random() * 2 - 1;
  }

  step(): StepEvents {
    const events: StepEvents = { dust: [], landed: 0, hit: 0 };
    if (this.done) return events;
    this.time += STEP;
    this.moveKolok(events);
    this.strikeCards(events);
    this.moveCards(events);

    const k = this.kolok;
    const stopped = Math.hypot(k.vx, k.vz) === 0 && k.y <= PAROK.kolok.halfThickness;
    if ((stopped && this.moving.size === 0) || this.time > 6) {
      restack(this.cards);
      this.done = true;
    }
    return events;
  }

  private moveKolok(events: StepEvents) {
    const k = this.kolok;
    const floor = PAROK.kolok.halfThickness;
    let speed = Math.hypot(k.vx, k.vz);
    k.vy -= GRAVITY * STEP;
    k.x += k.vx * STEP;
    k.y += k.vy * STEP;
    k.z += k.vz * STEP;

    // The spin carries it sideways, the same way every throw.
    const bend = PAROK.curve * STEP;
    const [bx, bz] = [k.vx, k.vz];
    k.vx = bx * Math.cos(bend) - bz * Math.sin(bend);
    k.vz = bx * Math.sin(bend) + bz * Math.cos(bend);

    const grounded = k.y <= floor;
    if (grounded) {
      k.y = floor;
      if (k.vy < -0.5) {
        // A light skip off uneven dirt, never a high bounce.
        k.vy = -k.vy * 0.3;
        const turn = this.signed() * 0.035;
        const [vx, vz] = [k.vx, k.vz];
        k.vx = vx * Math.cos(turn) - vz * Math.sin(turn);
        k.vz = vx * Math.sin(turn) + vz * Math.cos(turn);
        events.dust.push({ x: k.x, z: k.z, big: false });
      } else {
        k.vy = speed > 2.5 && this.random() < 0.02 ? 0.3 + this.random() * 0.3 : 0;
      }
    }

    const next = Math.max(0, speed - (grounded ? GROUND_DRAG : AIR_DRAG) * STEP);
    const keep = next < 0.15 || speed === 0 ? 0 : next / speed;
    k.vx *= keep;
    k.vz *= keep;
    speed *= keep;
    if (Math.hypot(k.x, k.z) > PAROK.arenaRadius) {
      k.vx = 0;
      k.vz = 0;
      speed = 0;
    }
    k.angle += (speed * this.spinRate + (speed > 0 ? this.twist : 0)) * STEP;
    this.twist *= 0.97;
    k.tilt = grounded ? k.tilt * 0.94 : Math.max(k.tilt * 0.94, Math.min(0.22, (k.y - floor) * 1.6));
  }

  private strikeCards(events: StepEvents) {
    const k = this.kolok;
    const speed = Math.hypot(k.vx, k.vz);
    if (speed < 0.4) return;
    const bottom = k.y - PAROK.kolok.halfThickness;
    for (const card of this.cards) {
      if (this.struck.has(card.id) || bottom > card.y + 0.05) continue;
      // Nearest point of the card to the kolok's middle, in the card's own frame.
      const dx = k.x - card.x;
      const dz = k.z - card.z;
      const c = Math.cos(card.angle);
      const s = Math.sin(card.angle);
      const lx = dx * c - dz * s;
      const lz = dx * s + dz * c;
      const ex = lx - Math.max(-PAROK.card.halfW, Math.min(PAROK.card.halfW, lx));
      const ez = lz - Math.max(-PAROK.card.halfH, Math.min(PAROK.card.halfH, lz));
      if (Math.hypot(ex, ez) > PAROK.kolok.radius * 0.85) continue;

      events.hit = Math.max(events.hit, Math.min(1, speed / 6));
      events.dust.push({ x: card.x, z: card.z, big: true });
      // A knock twists and rocks the shard.
      this.twist = this.signed() * speed * 2;
      k.tilt = Math.min(0.22, speed * 0.04);
      if (this.pile.has(card.id) && !this.pileHit) {
        this.scatter(speed);
      } else {
        this.struck.add(card.id);
        this.push(card, speed * (0.45 + this.random() * 0.25), Math.atan2(k.vx, k.vz) + Math.atan2(-dx, -dz) * 0.04 + this.signed() * 0.45);
      }
      return;
    }
  }

  /** The first contact with the pile loosens cards all through it. */
  private scatter(speed: number) {
    this.pileHit = true;
    const k = this.kolok;
    const heading = Math.atan2(k.vx, k.vz);
    const pile = this.cards.filter((c) => this.pile.has(c.id));
    for (const card of pile) {
      this.struck.add(card.id);
      const strength = speed * (0.1 + this.random() ** 1.7 * 0.62);
      // Weak ones only shift a little and stay with the pile.
      this.push(card, strength < 1.3 ? strength * 0.15 : strength, heading + this.signed() * 1.25);
    }
    const drag = 0.85 / (1 + pile.length * 0.012);
    k.vx *= drag;
    k.vz *= drag;
  }

  private push(card: Card, strength: number, heading: number) {
    // A card that is only nudged stays in the stack at its height, instead of
    // sinking through the ones under it; the rest fall to the ground.
    const floor = strength < 0.35 ? card.y : PAROK.card.thickness / 2;
    this.moving.set(card.id, {
      floor,
      vx: Math.sin(heading) * strength,
      vz: Math.cos(heading) * strength,
      vy: strength > 1.3 ? this.random() * strength * 0.25 : 0,
      spin: this.signed() * strength * 2.5,
    });
    if (strength > 2.2 && this.random() < 0.4) card.faceUp = !card.faceUp;
  }

  private moveCards(events: StepEvents) {
    for (const card of this.cards) {
      const m = this.moving.get(card.id);
      if (!m) continue;
      m.vy -= GRAVITY * STEP;
      card.x += m.vx * STEP;
      card.z += m.vz * STEP;
      card.y += m.vy * STEP;
      card.angle += m.spin * STEP;
      const grounded = card.y <= m.floor;
      if (grounded) {
        if (m.vy < -0.5) {
          events.landed++;
          if (events.landed === 1) events.dust.push({ x: card.x, z: card.z, big: false });
        }
        card.y = m.floor;
        m.vy = 0;
      }
      const speed = Math.hypot(m.vx, m.vz);
      const next = Math.max(0, speed - (grounded ? CARD_DRAG : AIR_DRAG) * STEP);
      const keep = speed === 0 ? 0 : next / speed;
      m.vx *= keep;
      m.vz *= keep;
      m.spin *= grounded ? 0.95 : 0.995;
      if (grounded && next < 0.05) this.moving.delete(card.id);
    }
  }

  run() {
    while (!this.done) this.step();
    return this;
  }
}
