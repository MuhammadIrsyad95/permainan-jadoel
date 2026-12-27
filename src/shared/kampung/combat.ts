/**
 * Slapstick scrapping: two buttons, short combos, and a village that minds.
 * Pure rules, so they can be tested without a scene.
 */
export type Button = "pukul" | "tendang" | "cakar";
export type Move = "pukul" | "pukul2" | "tendang" | "putar" | "cakar" | "cakar2" | "terkam" | "udara" | "gempur";

/** Seconds, metres and radians either side of straight ahead. */
export const MOVES: Record<Move, { time: number; hitAt: number; reach: number; arc: number; power: number }> = {
  pukul: { time: 0.3, hitAt: 0.12, reach: 1.15, arc: 0.9, power: 1 },
  pukul2: { time: 0.32, hitAt: 0.13, reach: 1.2, arc: 0.9, power: 1 },
  tendang: { time: 0.48, hitAt: 0.22, reach: 1.45, arc: 0.75, power: 2 },
  putar: { time: 0.66, hitAt: 0.34, reach: 1.6, arc: Math.PI, power: 3 },
  cakar: { time: 0.24, hitAt: 0.09, reach: 1.35, arc: 1.2, power: 2 },
  cakar2: { time: 0.24, hitAt: 0.09, reach: 1.35, arc: 1.2, power: 2 },
  terkam: { time: 0.55, hitAt: 0.24, reach: 1.9, arc: 1.2, power: 3 },
  /** Struck from the air, and the blow to the ground itself. */
  udara: { time: 0.45, hitAt: 0.1, reach: 2, arc: Math.PI, power: 2 },
  gempur: { time: 0.5, hitAt: 0.01, reach: 4.5, arc: Math.PI, power: 3 },
};

/** How long after a blow the next press still counts towards a combination. */
export const CHAIN = 0.45;

export interface Fighter {
  move: Move | null;
  /** Seconds into the move. */
  t: number;
  /** A press made during a move, played when it ends. */
  queued: Button | null;
  /** Blows of the running combination. */
  chain: Move[];
  chainLeft: number;
  /** Rest after a finisher. */
  cooldown: number;
}

export const CALM: Fighter = { move: null, t: 0, queued: null, chain: [], chainLeft: 0, cooldown: 0 };

/** Punch, punch, kick ends in a spinning kick; a second punch comes from the other hand. */
function nextMove(chain: Move[], button: Button): Move {
  // Two swipes of the claws, then a pounce.
  if (button === "cakar") return chain.at(-1) === "cakar2" ? "terkam" : chain.at(-1) === "cakar" ? "cakar2" : "cakar";
  if (button === "tendang") return chain.length >= 2 && chain.at(-1) !== "tendang" && chain.at(-2) !== "tendang" ? "putar" : "tendang";
  return chain.at(-1) === "pukul" ? "pukul2" : "pukul";
}

function start(f: Fighter, button: Button): Fighter {
  const move = nextMove(f.chain, button);
  const finisher = move === "putar" || move === "terkam";
  const chain = finisher ? [] : [...f.chain, move].slice(-3);
  return { ...f, move, t: 0, queued: null, chain, chainLeft: CHAIN, cooldown: finisher ? 0.5 : 0 };
}

export function press(f: Fighter, button: Button): Fighter {
  if (f.move) return { ...f, queued: button };
  return f.cooldown > 0 ? f : start(f, button);
}

/** Advances time; `struck` names the blow that lands during this step. */
export function step(f: Fighter, delta: number): { fighter: Fighter; struck: Move | null } {
  if (!f.move) {
    const chainLeft = Math.max(0, f.chainLeft - delta);
    return { fighter: { ...f, chainLeft, chain: chainLeft ? f.chain : [], cooldown: Math.max(0, f.cooldown - delta) }, struck: null };
  }
  const { time, hitAt } = MOVES[f.move];
  const t = f.t + delta;
  const struck = f.t < hitAt && t >= hitAt ? f.move : null;
  if (t < time) return { fighter: { ...f, t }, struck };
  const done: Fighter = { ...f, move: null, t: 0 };
  return { fighter: done.queued && done.cooldown <= 0 ? start(done, done.queued) : { ...done, queued: null }, struck };
}

/** Whether a blow thrown from `from`, facing `heading` (forward = sin, cos), reaches a body. */
export function reaches(move: Move, from: readonly [number, number], heading: number, at: readonly [number, number], radius = 0.3) {
  const { reach, arc } = MOVES[move];
  const [dx, dz] = [at[0] - from[0], at[1] - from[1]];
  const d = Math.hypot(dx, dz);
  if (d > reach + radius) return false;
  const off = Math.atan2(dx, dz) - heading;
  return d < 0.2 || Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) <= arc;
}

/** How cross the village is with the player. */
export interface Trouble {
  /** 0 none, 1 warned, 2 shunned, 3 taken home. */
  level: number;
  /** Seconds until it drops a level. */
  cool: number;
}

export const PEACE: Trouble = { level: 0, cool: 0 };
export const COOLING = 25;
/** Coins taken for the third offence. */
export const FINE = 10;

export function offend(t: Trouble): Trouble {
  return { level: Math.min(3, t.level + 1), cool: COOLING };
}

export function cool(t: Trouble, delta: number): Trouble {
  if (!t.level) return t;
  const left = t.cool - delta;
  if (left > 0) return { level: t.level, cool: left };
  return t.level === 1 ? PEACE : { level: t.level - 1, cool: COOLING };
}
