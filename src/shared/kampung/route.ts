/** Directions along the mapped roads. */
import { BRIDGE, ROADS } from "../../config/guguak";
import type { Point } from "./terrain";

const key = (p: Point) => `${p[0]},${p[1]}`;
const points = new Map<string, Point>();
const links = new Map<string, Set<string>>();
const segments: [Point, Point][] = [];

function join(a: Point, b: Point) {
  const [ka, kb] = [key(a), key(b)];
  points.set(ka, a);
  points.set(kb, b);
  (links.get(ka) ?? links.set(ka, new Set()).get(ka)!).add(kb);
  (links.get(kb) ?? links.set(kb, new Set()).get(kb)!).add(ka);
  segments.push([a, b]);
}
for (const [, line] of ROADS) for (let i = 1; i < line.length; i++) join(line[i - 1], line[i]);
join(BRIDGE[0], BRIDGE[1]);

/** The nearest spot on any road, and the two ends of the stretch it is on. */
function snap([x, z]: Point) {
  let best = { d: Infinity, at: [x, z] as Point, a: segments[0][0], b: segments[0][1] };
  for (const [a, b] of segments) {
    const ex = b[0] - a[0];
    const ez = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez || 1)));
    const at: Point = [a[0] + ex * t, a[1] + ez * t];
    const d = Math.hypot(at[0] - x, at[1] - z);
    if (d < best.d) best = { d, at, a, b };
  }
  return best;
}

const dist = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** From here to there: onto the road, along it, and off at the end. */
export function route(from: Point, to: Point): Point[] {
  const start = snap(from);
  const end = snap(to);
  if ((key(start.a) === key(end.a) && key(start.b) === key(end.b)) || dist(from, to) < 12) return [from, to];
  const cost = new Map<string, number>();
  const came = new Map<string, string>();
  const open = new Set<string>();
  for (const p of [start.a, start.b]) {
    cost.set(key(p), dist(start.at, p));
    open.add(key(p));
  }
  const goals = new Set([key(end.a), key(end.b)]);
  let found: string | null = null;
  let best = Infinity;
  while (open.size) {
    let current = "";
    let low = Infinity;
    for (const k of open) if (cost.get(k)! < low) [current, low] = [k, cost.get(k)!];
    open.delete(current);
    if (low >= best) break;
    if (goals.has(current)) {
      const total = low + dist(points.get(current)!, end.at);
      if (total < best) [best, found] = [total, current];
    }
    for (const next of links.get(current) ?? []) {
      const c = low + dist(points.get(current)!, points.get(next)!);
      if (c < (cost.get(next) ?? Infinity)) {
        cost.set(next, c);
        came.set(next, current);
        open.add(next);
      }
    }
  }
  // Roads that do not connect: point straight there.
  if (!found) return [from, to];
  const path: Point[] = [];
  for (let k: string | undefined = found; k; k = came.get(k)) path.unshift(points.get(k)!);
  return [from, start.at, ...path, end.at, to];
}

/** The next corner worth steering for, and the length still to travel. */
export function guide(path: readonly Point[], at: Point): { next: Point; left: number } {
  let nearest = 1;
  let best = Infinity;
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1], path[i]];
    const ex = b[0] - a[0];
    const ez = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((at[0] - a[0]) * ex + (at[1] - a[1]) * ez) / (ex * ex + ez * ez || 1)));
    const d = Math.hypot(a[0] + ex * t - at[0], a[1] + ez * t - at[1]);
    if (d < best) [best, nearest] = [d, i];
  }
  while (nearest < path.length - 1 && dist(at, path[nearest]) < 6) nearest++;
  let left = dist(at, path[nearest]);
  for (let i = nearest + 1; i < path.length; i++) left += dist(path[i - 1], path[i]);
  return { next: path[nearest], left };
}
