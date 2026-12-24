/** Turned rectangles and mapped outlines: fitting, overlap and trimming. Pure. */
import type { Rect } from "../../config/guguak";
import type { Point } from "./terrain";

/** A point given in a rectangle's own frame (+z is its front), in the world. */
export const onRect = ([x, z, , , turn]: Rect, lx: number, lz: number): Point => [x + lx * Math.cos(turn) + lz * Math.sin(turn), z - lx * Math.sin(turn) + lz * Math.cos(turn)];

/** A world point in a rectangle's frame. */
export const inFrame = ([x, z, , , turn]: Rect, px: number, pz: number): Point => [(px - x) * Math.cos(turn) - (pz - z) * Math.sin(turn), (px - x) * Math.sin(turn) + (pz - z) * Math.cos(turn)];

export const corners = (r: Rect): Point[] => [
  onRect(r, -r[2] / 2, -r[3] / 2),
  onRect(r, r[2] / 2, -r[3] / 2),
  onRect(r, r[2] / 2, r[3] / 2),
  onRect(r, -r[2] / 2, r[3] / 2),
];

const signed = (p: readonly Point[]) => p.reduce((sum, [x, z], i) => sum + p[(i + p.length - 1) % p.length][0] * z - x * p[(i + p.length - 1) % p.length][1], 0) / 2;
export const polygonArea = (p: readonly Point[]) => Math.abs(signed(p));

/** Ground two rectangles share, in square metres. */
export function overlapArea(a: Rect, b: Rect): number {
  if (Math.hypot(a[0] - b[0], a[1] - b[1]) > (Math.hypot(a[2], a[3]) + Math.hypot(b[2], b[3])) / 2) return 0;
  // One cut by each side of the other in turn (Sutherland-Hodgman).
  let shape = corners(a);
  const clip = corners(b);
  const way = Math.sign(signed(clip));
  for (let i = 0; i < 4 && shape.length; i++) {
    const [p, q] = [clip[i], clip[(i + 1) % 4]];
    const side = ([x, z]: Point) => way * ((q[0] - p[0]) * (z - p[1]) - (q[1] - p[1]) * (x - p[0]));
    const next: Point[] = [];
    shape.forEach((s, k) => {
      const e = shape[(k + 1) % shape.length];
      const [ds, de] = [side(s), side(e)];
      if (ds >= 0) next.push(s);
      if (ds * de < 0) next.push([s[0] + ((e[0] - s[0]) * ds) / (ds - de), s[1] + ((e[1] - s[1]) * ds) / (ds - de)]);
    });
    shape = next;
  }
  return shape.length < 3 ? 0 : polygonArea(shape);
}

/** How near a stretch of line comes to a rectangle; zero when it crosses it. */
export function lineGap(rect: Rect, a: Point, b: Point): number {
  const [ax, az] = inFrame(rect, a[0], a[1]);
  const [bx, bz] = inFrame(rect, b[0], b[1]);
  const [hw, hd] = [rect[2] / 2, rect[3] / 2];
  const out = (x: number, z: number) => Math.hypot(Math.max(0, Math.abs(x) - hw), Math.max(0, Math.abs(z) - hd));
  // The part of the line inside the slabs, if any, means it crosses.
  let from = 0;
  let to = 1;
  for (const [s, d, h] of [[ax, bx - ax, hw], [az, bz - az, hd]]) {
    if (Math.abs(d) < 1e-9) {
      if (Math.abs(s) > h) from = 2;
      continue;
    }
    const [t0, t1] = [(-h - s) / d, (h - s) / d];
    from = Math.max(from, Math.min(t0, t1));
    to = Math.min(to, Math.max(t0, t1));
  }
  if (from <= to) return 0;
  let best = Math.min(out(ax, az), out(bx, bz));
  for (const [cx, cz] of [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]]) {
    const [ex, ez] = [bx - ax, bz - az];
    const t = Math.max(0, Math.min(1, ((cx - ax) * ex + (cz - az) * ez) / (ex * ex + ez * ez || 1)));
    best = Math.min(best, Math.hypot(ax + ex * t - cx, az + ez * t - cz));
  }
  return best;
}

/** 0 front (+z), 1 right (+x), 2 back, 3 left. */
export type Side = 0 | 1 | 2 | 3;

/** The strip of ground just outside one side. */
export function beside(rect: Rect, side: Side, depth: number, share = 1): Rect {
  const [, , w, d, turn] = rect;
  const [lx, lz] = [[0, d / 2 + depth / 2], [w / 2 + depth / 2, 0], [0, -d / 2 - depth / 2], [-w / 2 - depth / 2, 0]][side];
  const [x, z] = onRect(rect, lx, lz);
  return side % 2 ? [x, z, depth, d * share, turn] : [x, z, w * share, depth, turn];
}

/** The rectangle with one side drawn in. */
export function trim(rect: Rect, side: Side, by: number): Rect {
  const [, , w, d, turn] = rect;
  const [x, z] = onRect(rect, side === 1 ? -by / 2 : side === 3 ? by / 2 : 0, side === 0 ? -by / 2 : side === 2 ? by / 2 : 0);
  return side % 2 ? [x, z, w - by, d, turn] : [x, z, w, d - by, turn];
}

/**
 * An outline split into rectangles that do not overlap, largest first, so that
 * an L-shaped house stays L-shaped instead of filling its whole bounding box.
 * `turn` is the direction of the outline's longest wall.
 */
export function decompose(outline: readonly Point[], turn: number): Rect[] {
  const origin: Rect = [outline[0][0], outline[0][1], 0, 0, turn];
  const local = outline.map(([x, z]) => inFrame(origin, x, z));
  /** Corner lines, with those a few tens of centimetres apart read as one. */
  const lines = (values: number[]) => {
    const out: number[][] = [];
    for (const v of [...values].sort((a, b) => a - b)) {
      const last = out[out.length - 1];
      if (last && v - last[0] < 0.9) last.push(v);
      else out.push([v]);
    }
    return out.map((g) => g.reduce((a, b) => a + b, 0) / g.length);
  };
  const us = lines(local.map((p) => p[0]));
  const vs = lines(local.map((p) => p[1]));
  const within = (x: number, z: number) => {
    let inside = false;
    for (let i = 0; i < local.length; i++) {
      const [ax, az] = local[i];
      const [bx, bz] = local[(i + local.length - 1) % local.length];
      if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
    }
    return inside;
  };
  const free = vs.slice(1).map((v, j) => us.slice(1).map((u, i) => within((u + us[i]) / 2, (v + vs[j]) / 2)));
  const out: Rect[] = [];
  while (out.length < 5) {
    let best = { area: 0, i0: 0, i1: 0, j0: 0, j1: 0 };
    for (let j0 = 0; j0 < free.length; j0++) {
      const open = us.slice(1).map(() => true);
      for (let j1 = j0; j1 < free.length; j1++) {
        open.forEach((o, i) => (open[i] = o && free[j1][i]));
        for (let i0 = 0; i0 < open.length; i0++) {
          for (let i1 = i0; i1 < open.length && open[i1]; i1++) {
            const [w, d] = [us[i1 + 1] - us[i0], vs[j1 + 1] - vs[j0]];
            if (w * d > best.area && (!out.length || Math.min(w, d) >= 1.6)) best = { area: w * d, i0, i1, j0, j1 };
          }
        }
      }
    }
    if (best.area < (out.length ? 4 : 0.5)) break;
    for (let j = best.j0; j <= best.j1; j++) for (let i = best.i0; i <= best.i1; i++) free[j][i] = false;
    const [x, z] = onRect(origin, (us[best.i0] + us[best.i1 + 1]) / 2, (vs[best.j0] + vs[best.j1 + 1]) / 2);
    out.push([x, z, us[best.i1 + 1] - us[best.i0], vs[best.j1 + 1] - vs[best.j0], turn]);
  }
  return out;
}
