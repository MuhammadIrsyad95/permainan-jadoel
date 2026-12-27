/**
 * The supernatural foes: how they stalk, strike, guard, flinch and fall, and how the hero's defence answers them.
 * Pure rules, so they can be tested without a scene.
 */
import type { Move } from "./combat";

export type FoeKind = "kera" | "bayangan" | "cindaku";

export const FOES: Record<FoeKind, {
  name: string;
  hp: number;
  speed: number;
  radius: number;
  damage: number;
  /** Seconds of warning before a blow, and of opening after it. */
  windup: number;
  recover: number;
  reach: number;
  sight: number;
  /** How often it guards against a punch or a kick. */
  guard: number;
  /** How fast it leaps in with a blow. */
  lunge: number;
}> = {
  kera: { name: "Siluman Kera", hp: 6, speed: 5.2, radius: 0.4, damage: 9, windup: 0.45, recover: 0.7, reach: 1.4, sight: 14, guard: 0.1, lunge: 7 },
  bayangan: { name: "Pendekar Bayangan", hp: 11, speed: 3.8, radius: 0.4, damage: 14, windup: 0.6, recover: 0.6, reach: 1.6, sight: 13, guard: 0.45, lunge: 5 },
  cindaku: { name: "Cindaku Rimba", hp: 40, speed: 3.4, radius: 0.8, damage: 24, windup: 0.9, recover: 1.1, reach: 2.4, sight: 17, guard: 0.15, lunge: 6 },
};

export type Phase = "idle" | "chase" | "windup" | "strike" | "recover" | "guard" | "hurt" | "stagger" | "down";

export interface Foe {
  kind: FoeKind;
  home: readonly [number, number];
  x: number;
  z: number;
  /** Forward = (sin, cos). */
  heading: number;
  hp: number;
  phase: Phase;
  /** Seconds in this phase. */
  t: number;
  /** Rest before it may strike again. */
  wait: number;
}

export const spawn = (kind: FoeKind, home: readonly [number, number]): Foe => ({ kind, home, x: home[0], z: home[1], heading: 0, hp: FOES[kind].hp, phase: "idle", t: 0, wait: 0 });

/** A fallen foe is back after this long. */
export const RETURN = 60;
/** How far from home it will follow. */
const LEASH = 40;
/** When in a strike the blow lands. */
const LANDS = 0.12;

type Walk = (from: readonly [number, number], to: readonly [number, number], radius: number) => readonly [number, number];

const enter = (f: Foe, phase: Phase) => {
  f.phase = phase;
  f.t = 0;
};

const turnTo = (f: Foe, goal: number, by: number) => {
  f.heading += Math.atan2(Math.sin(goal - f.heading), Math.cos(goal - f.heading)) * Math.min(1, by);
};

/**
 * Moves one foe on by `delta`, changing it in place. `hidden`: the hero cannot be got at.
 * Returns the damage of a blow that reaches the hero in this step, or 0.
 */
export function tickFoe(f: Foe, hero: readonly [number, number], hidden: boolean, delta: number, walk: Walk): number {
  const kind = FOES[f.kind];
  const before = f.t;
  f.t += delta;
  f.wait = Math.max(0, f.wait - delta);
  const [dx, dz] = [hero[0] - f.x, hero[1] - f.z];
  const far = Math.hypot(dx, dz);
  const towards = Math.atan2(dx, dz);
  const go = (heading: number, pace: number) => {
    [f.x, f.z] = walk([f.x, f.z], [f.x + Math.sin(heading) * pace * delta, f.z + Math.cos(heading) * pace * delta], kind.radius);
  };
  switch (f.phase) {
    case "down":
      if (f.t >= RETURN) Object.assign(f, spawn(f.kind, f.home));
      break;
    case "idle": {
      if (!hidden && far < kind.sight) {
        enter(f, "chase");
        break;
      }
      const home = Math.hypot(f.home[0] - f.x, f.home[1] - f.z);
      if (home > 1.5) {
        turnTo(f, Math.atan2(f.home[0] - f.x, f.home[1] - f.z), delta * 4);
        go(f.heading, kind.speed * 0.4);
      }
      // Left alone, its wounds close.
      else f.hp = kind.hp;
      break;
    }
    case "chase":
      if (hidden || far > kind.sight * 2 || Math.hypot(f.home[0] - f.x, f.home[1] - f.z) > LEASH) {
        enter(f, "idle");
        break;
      }
      turnTo(f, towards, delta * 8);
      if (far < kind.reach * 0.9 && f.wait <= 0) enter(f, "windup");
      else if (far > kind.reach * 0.85) go(f.heading, kind.speed);
      // Waiting for its moment, it circles.
      else go(f.heading + Math.PI / 2, kind.speed * 0.35);
      break;
    case "windup":
      // It aims for most of the warning, then commits: a late step aside gets clear.
      if (f.t < kind.windup * 0.65) turnTo(f, towards, delta * 7);
      if (f.t >= kind.windup) enter(f, "strike");
      break;
    case "strike": {
      if (far > kind.radius + 0.5) go(f.heading, kind.lunge);
      const off = Math.abs(Math.atan2(Math.sin(towards - f.heading), Math.cos(towards - f.heading)));
      const lands = before < LANDS && f.t >= LANDS && !hidden && far < kind.reach && off < 1.2;
      if (f.t >= 0.3) enter(f, "recover");
      return lands ? kind.damage : 0;
    }
    case "recover":
      if (f.t >= kind.recover) {
        f.wait = 0.4;
        enter(f, "chase");
      }
      break;
    case "guard":
      turnTo(f, towards, delta * 8);
      if (f.t >= 0.75) enter(f, "chase");
      break;
    case "hurt":
      if (f.t >= 0.35) enter(f, "chase");
      break;
    case "stagger":
      if (f.t >= 1.5) enter(f, "chase");
      break;
  }
  return 0;
}

export type Struck = "kena" | "tumbang" | "ditangkis" | null;

/** A blow of the hero's lands on a foe. Claws get through half a guard, the ground smash through all of it. */
export function hurtFoe(f: Foe, move: Move, power: number, chance: number): Struck {
  if (f.phase === "down") return null;
  const claws = move === "cakar" || move === "cakar2" || move === "terkam";
  const smash = move === "gempur";
  const open = f.phase === "stagger" || f.phase === "recover" || f.phase === "hurt" || f.phase === "strike";
  if (!smash && !claws && !open && (f.phase === "guard" || chance < FOES[f.kind].guard)) {
    if (f.phase !== "guard") enter(f, "guard");
    return "ditangkis";
  }
  // A blow into a staggered foe tells double.
  f.hp -= power * (f.phase === "stagger" ? 2 : 1) * (claws && f.phase === "guard" ? 0.5 : 1);
  if (f.hp <= 0) {
    f.hp = 0;
    enter(f, "down");
    return "tumbang";
  }
  // The big one does not flinch from a light blow.
  if (f.kind !== "cindaku" || power >= 3) enter(f, "hurt");
  return "kena";
}

export type Answer = "elak" | "counter" | "tangkis" | "kena";

/** A guard raised this soon before the blow turns it back. */
export const PARRY = 0.28;

/** How the hero takes a blow: `guardFor` is how long the guard has been up, or null. */
export function answer(guardFor: number | null, dodging: boolean): Answer {
  if (dodging) return "elak";
  if (guardFor === null) return "kena";
  return guardFor <= PARRY ? "counter" : "tangkis";
}

/** The part of the damage that gets through. */
export const taken = (damage: number, how: Answer) => (how === "kena" ? damage : how === "tangkis" ? Math.round(damage * 0.2) : 0);
export const stagger = (f: Foe) => enter(f, "stagger");
