/**
 * Every mapped building as solid rectangles that stay clear of one another and
 * of the roads. The mapped outlines do not overlap; fitting one box to each did.
 */
import { BUILDINGS, FOOTPRINTS, ROADS, type Rect } from "../../config/guguak";
import { decompose, lineGap, overlapArea, trim, type Side } from "./shapes";
import type { Point } from "./terrain";

export interface Block {
  rect: Rect;
  /** Which mapped building it is part of. */
  building: number;
}

const SMALLEST = 1.2;
/** Open ground kept between a wall and the edge of the road. */
export const VERGE = 0.15;

const stretches: { a: Point; b: Point; half: number }[] = ROADS.flatMap(([width, points]) => points.slice(1).map((b, i) => ({ a: points[i], b, half: width / 2 })));

const CELL = 40;
const near = new Map<string, typeof stretches>();
for (const s of stretches) {
  const [x0, x1] = [Math.min(s.a[0], s.b[0]), Math.max(s.a[0], s.b[0])];
  const [z0, z1] = [Math.min(s.a[1], s.b[1]), Math.max(s.a[1], s.b[1])];
  for (let i = Math.floor((x0 - 20) / CELL); i <= Math.floor((x1 + 20) / CELL); i++) {
    for (let j = Math.floor((z0 - 20) / CELL); j <= Math.floor((z1 + 20) / CELL); j++) {
      const key = `${i},${j}`;
      (near.get(key) ?? near.set(key, []).get(key)!).push(s);
    }
  }
}

/** By how much a rectangle reaches onto a road; zero or less is clear. */
export function onRoadBy(rect: Rect, margin = VERGE): number {
  let worst = -1;
  for (const { a, b, half } of near.get(`${Math.floor(rect[0] / CELL)},${Math.floor(rect[1] / CELL)}`) ?? []) {
    worst = Math.max(worst, half + margin - lineGap(rect, a, b));
  }
  return worst;
}

/**
 * The rectangle drawn in from whichever side loses least, until `clear` holds.
 * Null when that cannot be done without leaving a sliver.
 */
export function fit(rect: Rect, clear: (r: Rect) => boolean): Rect | null {
  if (clear(rect)) return rect;
  let best: Rect | null = null;
  for (const side of [0, 1, 2, 3] as Side[]) {
    const long = side % 2 ? rect[2] : rect[3];
    for (let by = 0.15; long - by >= SMALLEST; by += 0.15) {
      const next = trim(rect, side, by);
      if (!clear(next)) continue;
      if (!best || next[2] * next[3] > best[2] * best[3]) best = next;
      break;
    }
  }
  if (best) return best;
  // Caught on two sides: take a step off each long side and try again.
  const [, , w, d] = rect;
  if (Math.min(w, d) - 0.5 < SMALLEST) return null;
  return fit(trim(trim(trim(trim(rect, 0, 0.25), 2, 0.25), 1, 0.25), 3, 0.25), clear);
}

export interface Fitted {
  blocks: Block[];
  /** Buildings that could not be fitted anywhere off the road. */
  lost: number[];
}

function build(): Fitted {
  let blocks: (Block | null)[] = FOOTPRINTS.flatMap((outline, building) => {
    const pieces = decompose(outline, BUILDINGS[building][4]);
    return pieces.map((rect) => ({ rect, building }));
  });
  const lost: number[] = [];

  // Off the roads.
  blocks = blocks.map((b) => {
    if (!b) return b;
    const rect = fit(b.rect, (r) => onRoadBy(r) <= 0);
    return rect ? { ...b, rect } : null;
  });

  // Apart from one another: snapping corner lines can nudge a wall into a neighbour.
  const grid = new Map<string, number[]>();
  const order = blocks.map((_, i) => i).filter((i) => blocks[i]);
  // The larger of two keeps its shape.
  order.sort((a, b) => blocks[b]!.rect[2] * blocks[b]!.rect[3] - blocks[a]!.rect[2] * blocks[a]!.rect[3]);
  for (const i of order) {
    const block = blocks[i]!;
    const [x, z] = block.rect;
    const [ci, cj] = [Math.floor(x / CELL), Math.floor(z / CELL)];
    const others: Rect[] = [];
    for (let a = ci - 1; a <= ci + 1; a++) {
      for (let b = cj - 1; b <= cj + 1; b++) for (const k of grid.get(`${a},${b}`) ?? []) if (blocks[k]!.building !== block.building) others.push(blocks[k]!.rect);
    }
    const rect = fit(block.rect, (r) => others.every((o) => overlapArea(r, o) < 0.02));
    if (!rect) {
      blocks[i] = null;
      continue;
    }
    blocks[i] = { ...block, rect };
    const key = `${ci},${cj}`;
    (grid.get(key) ?? grid.set(key, []).get(key)!).push(i);
  }

  const kept = blocks.filter((b): b is Block => b !== null);
  const present = new Set(kept.map((b) => b.building));
  FOOTPRINTS.forEach((_, i) => present.has(i) || lost.push(i));
  return { blocks: kept, lost };
}

export const FITTED = build();
