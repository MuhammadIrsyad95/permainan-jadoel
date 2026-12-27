/** The village as data: zones, collision, roads and fields. Pure, so it can be tested. */
import { CLIFF, LANDMARKS, ROADS, type Rect } from "../../config/guguak";
import { mulberry32 } from "../rng";
import { CANOPIES, FENCES, FIELD, HOUSES, LAPAU, MINARET, MOSQUE, PLAZA, SCHOOL, SPOTS } from "./places";
import { FEATURES } from "../../config/features";
import { deckY, ground, KELOK, nearestOn, type Point } from "./terrain";
import { topAt } from "./tops";

export type { Point };

/** Where the player may walk. */
export const BOUNDS = { minX: -280, maxX: 520, minZ: -750, maxZ: 580 } as const;

export const CHUNK = 60;
/** near: detailed and alive · mid: plain shapes · far: skyline only. */
export type Zone = "near" | "mid" | "far";
export const NEAR = 75;
export const MID = 155;
/** A zone is only left this much further out than it is entered, so edges do not flicker. */
const SLACK = 8;

export const chunkKey = (x: number, z: number) => `${Math.floor(x / CHUNK)},${Math.floor(z / CHUNK)}`;

export function zoneOf(key: string, x: number, z: number, was: Zone = "far"): Zone {
  const [i, j] = key.split(",").map(Number);
  // Distance to the nearest point of the square.
  const dx = Math.max(i * CHUNK - x, 0, x - (i + 1) * CHUNK);
  const dz = Math.max(j * CHUNK - z, 0, z - (j + 1) * CHUNK);
  const d = Math.hypot(dx, dz);
  if (d < NEAR + (was === "near" ? SLACK : 0)) return "near";
  if (d < MID + (was !== "far" ? SLACK : 0)) return "mid";
  return "far";
}

export const inBounds = (x: number, z: number) => x >= BOUNDS.minX && x <= BOUNDS.maxX && z >= BOUNDS.minZ && z <= BOUNDS.maxZ;

/** The painted walls along both sides of the bamboo bend, open where lanes join. */
export const KELOK_WALLS: readonly Rect[] = (() => {
  const walls: Rect[] = [];
  for (let i = 1; i < KELOK.length; i++) {
    const [[ax, az], [bx, bz]] = [KELOK[i - 1], KELOK[i]];
    const length = Math.hypot(bx - ax, bz - az);
    for (let t = 0.8; t < length; t += 1.6) {
      for (const side of [-3.5, 3.5]) {
        const x = ax + ((bx - ax) * t) / length - ((bz - az) / length) * side;
        const z = az + ((bz - az) * t) / length + ((bx - ax) / length) * side;
        if (roadDistance(x, z).d > 2.8) walls.push([x, z, 1.6, 0.5, Math.atan2(az - bz, bx - ax)]);
      }
    }
  }
  return walls;
})();

/** Everything solid, filed by square. */
export const SOLIDS: readonly Rect[] = [...HOUSES, ...SCHOOL, MOSQUE, MINARET, ...FENCES, ...Object.values(SPOTS), LANDMARKS.toko, LAPAU, ...KELOK_WALLS];
const grid = new Map<string, Rect[]>();
for (const rect of SOLIDS) {
  const reach = Math.hypot(rect[2], rect[3]) / 2 + 1;
  const keys = new Set<string>();
  for (const dx of [-reach, reach]) for (const dz of [-reach, reach]) keys.add(chunkKey(rect[0] + dx, rect[1] + dz));
  for (const key of keys) grid.set(key, [...(grid.get(key) ?? []), rect]);
}

/** A point in a rectangle's own frame. */
function local([cx, cz, , , turn]: Rect, x: number, z: number): Point {
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  const dx = x - cx;
  const dz = z - cz;
  return [dx * c - dz * s, dx * s + dz * c];
}

export function insideSolid(x: number, z: number, margin = 0): boolean {
  return (grid.get(chunkKey(x, z)) ?? []).some((rect) => {
    const [lx, lz] = local(rect, x, z);
    return Math.abs(lx) < rect[2] / 2 + margin && Math.abs(lz) < rect[3] / 2 + margin;
  });
}

/** A house between the camera and the player; the low painted walls do not count. */
export const blocksView = (x: number, z: number, margin = 0) =>
  underCanopy(x, z) || (insideSolid(x, z, margin) && !KELOK_WALLS.some((w) => Math.abs(w[0] - x) < 1.4 && Math.abs(w[1] - z) < 1.4));

/** Under a terrace or lapau roof. */
export const underCanopy = (x: number, z: number) =>
  CANOPIES.some((rect) => {
    if (Math.abs(rect[0] - x) > 12 || Math.abs(rect[1] - z) > 12) return false;
    const [lx, lz] = local(rect, x, z);
    return Math.abs(lx) < rect[2] / 2 && Math.abs(lz) < rect[3] / 2;
  });

/** How far below a roof the feet may be and still step up onto it. */
const STEP = 0.35;

/** What is under the feet: the land or the bridge, or a roof no higher than `feet`. */
export function surfaceAt(x: number, z: number, feet: number): number {
  let y = ground(x, z).y;
  for (const rect of grid.get(chunkKey(x, z)) ?? []) {
    const [lx, lz] = local(rect, x, z);
    if (Math.abs(lx) >= rect[2] / 2 || Math.abs(lz) >= rect[3] / 2) continue;
    const top = topAt(rect, x, z);
    if (feet >= top - STEP && top > y) y = top;
  }
  return y;
}

export interface Wall {
  /** The way out of the wall, unit length. */
  nx: number;
  nz: number;
  top: number;
  rect: Rect;
}

/** The nearest wall within `reach` of the body that still stands `over` metres above the feet. */
export function findWall(x: number, z: number, feet: number, reach: number, over: number): Wall | null {
  let found: Wall | null = null;
  let best = reach;
  for (const rect of grid.get(chunkKey(x, z)) ?? []) {
    const [lx, lz] = local(rect, x, z);
    const gx = Math.abs(lx) - rect[2] / 2;
    const gz = Math.abs(lz) - rect[3] / 2;
    const gap = Math.max(gx, gz);
    // Beside a face, not out past its corner.
    if (gap < 0 || gap > best || Math.min(gx, gz) > 0) continue;
    const top = topAt(rect, x, z);
    if (top - feet < over) continue;
    const [ax, az] = gx > gz ? [Math.sign(lx), 0] : [0, Math.sign(lz)];
    const c = Math.cos(rect[4]);
    const s = Math.sin(rect[4]);
    found = { nx: ax * c + az * s, nz: -ax * s + az * c, top, rect };
    best = gap;
  }
  return found;
}

/** Pushes a round body out of the walls and keeps it in the village. Walls lower than `feet` are passed over. */
export function resolve(x: number, z: number, radius: number, feet = -Infinity): Point {
  for (let pass = 0; pass < 3; pass++) {
    for (const rect of grid.get(chunkKey(x, z)) ?? []) {
      const [lx, lz] = local(rect, x, z);
      const ox = rect[2] / 2 + radius - Math.abs(lx);
      const oz = rect[3] / 2 + radius - Math.abs(lz);
      if (ox <= 0 || oz <= 0) continue;
      if (feet > -Infinity && feet >= topAt(rect, x, z) - STEP) continue;
      // Out by the shorter way.
      const [px, pz] = ox < oz ? [ox * (lx < 0 ? -1 : 1), 0] : [0, oz * (lz < 0 ? -1 : 1)];
      const c = Math.cos(rect[4]);
      const s = Math.sin(rect[4]);
      x += px * c + pz * s;
      z += -px * s + pz * c;
    }
  }
  return [Math.min(BOUNDS.maxX, Math.max(BOUNDS.minX, x)), Math.min(BOUNDS.maxZ, Math.max(BOUNDS.minZ, z))];
}

export function roadDistance(x: number, z: number): { d: number; x: number; z: number } {
  // Squared distances and no objects made on the way: laying out the village asks this very often.
  let best = Infinity;
  let bx = x;
  let bz = z;
  for (const [, points] of ROADS) {
    for (let i = 1; i < points.length; i++) {
      const ax = points[i - 1][0];
      const az = points[i - 1][1];
      const ex = points[i][0] - ax;
      const ez = points[i][1] - az;
      let t = ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1);
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const px = ax + ex * t;
      const pz = az + ez * t;
      const d = (px - x) * (px - x) + (pz - z) * (pz - z);
      if (d < best) {
        best = d;
        bx = px;
        bz = pz;
      }
    }
  }
  return { d: Math.sqrt(best), x: bx, z: bz };
}

/** Whether a point is in a lane too narrow for a car, and on no wider road. */
export function inGang(x: number, z: number) {
  let narrow = false;
  for (const [width, points] of ROADS) {
    for (let i = 1; i < points.length; i++) {
      const [ax, az] = points[i - 1];
      const [ex, ez] = [points[i][0] - ax, points[i][1] - az];
      const t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1)));
      if (Math.hypot(ax + ex * t - x, az + ez * t - z) > width / 2 + 0.3) continue;
      if (width > 2.4) return false;
      narrow = true;
    }
  }
  return narrow;
}

/** The free spot on a road nearest to where something should stand; `aside` steps off the middle. */
export function onRoad(x: number, z: number, aside = 0): Point {
  const road = roadDistance(x, z);
  // Whichever side of the road has room.
  for (const [dx, dz] of aside ? [[aside, 0], [-aside, 0], [0, aside], [0, -aside]] : []) {
    if (!insideSolid(road.x + dx, road.z + dz, 0.6) && walkable(road.x + dx, road.z + dz)) return [road.x + dx, road.z + dz];
  }
  return resolve(road.x, road.z, 0.6);
}

export interface Plot {
  x: number;
  z: number;
  w: number;
  d: number;
}

/** The north-south road through the eastern fields: how far east it runs at this z. */
function fieldRoad(z: number) {
  let best = -Infinity;
  for (const [, points] of ROADS) {
    for (let i = 1; i < points.length; i++) {
      const [[ax, az], [bx, bz]] = [points[i - 1], points[i]];
      if (az === bz || z < Math.min(az, bz) || z > Math.max(az, bz)) continue;
      const x = ax + ((bx - ax) * (z - az)) / (bz - az);
      if (x > 300 && x < 440) best = Math.max(best, x);
    }
  }
  return best;
}

const open = (x: number, z: number, w: number, d: number, clearance: number) =>
  [-1, 0, 1].every((i) => [-1, 0, 1].every((j) => {
    const [px, pz] = [x + (i * w) / 2, z + (j * d) / 2];
    return !insideSolid(px, pz, 1) && roadDistance(px, pz).d > clearance && ground(px, pz).slope < 0.2;
  }));

/** Fish ponds between the houses and the road, where the street photographs show them. */
export const PONDS: readonly Plot[] = (() => {
  const found: Plot[] = [];
  for (let z = 250; z <= 340 && found.length < 4; z += 6) {
    const road = fieldRoad(z);
    for (let x = road - 11; road > 0 && x > road - 34; x -= 3) {
      const pond = { x, z, w: 11, d: 10 };
      if (found.some((p) => Math.abs(p.x - x) < 13 && Math.abs(p.z - z) < 12) || !open(x, z, 11, 10, 3.5)) continue;
      found.push(pond);
      break;
    }
  }
  return found;
})();

/**
 * Rice fields: east of the eastern road, towards Kubu Parabek. This is the
 * transition out of Guguak Tinggi, not part of its core; plot edges are not mapped.
 */
export const SAWAH: readonly Plot[] = (() => {
  const plots: Plot[] = [];
  for (let x = 330; x < 480; x += 18) {
    for (let z = 56; z < 416; z += 14) {
      const road = fieldRoad(z);
      if (x - 8 < (road > 0 ? road + 5 : 404)) continue;
      if (open(x, z, 16, 12, 5.5)) plots.push({ x, z, w: 16, d: 12 });
    }
  }
  return plots;
})();

const within = (plots: readonly Plot[], x: number, z: number, margin = 0) => plots.some((p) => Math.abs(x - p.x) < p.w / 2 + margin && Math.abs(z - p.z) < p.d / 2 + margin);
export const inSawah = (x: number, z: number) => within(SAWAH, x, z);

/** Ground a person can stand on: not a cliff, not the gorge, not a pond. */
export const walkable = (x: number, z: number) => {
  // The bridge hangs far above the river, and is the one way over.
  if (deckY(x, z) !== null) return true;
  const g = ground(x, z);
  return g.slope < 0.55 && g.y > -10 && !within(PONDS, x, z);
};

/** One move on foot or by bicycle: stopped by walls, slides along cliffs. */
export function move(from: Point, to: Point, radius: number, feet?: number): Point {
  const next = resolve(to[0], to[1], radius, feet);
  // Someone on foot who came down on a steep place may walk off it.
  const stuck = feet !== undefined && !walkable(from[0], from[1]);
  for (const [x, z] of [next, [next[0], from[1]], [from[0], next[1]]] as const) {
    if (walkable(x, z) || stuck || (feet !== undefined && surfaceAt(x, z, feet) > ground(x, z).y + 0.5)) return [x, z];
  }
  return from;
}

/** A name for the HUD where the player is somewhere worth naming. */
export function placeName(x: number, z: number): string | null {
  if (deckY(x, z) !== null) return "Jembatan Guranti";
  if (Math.abs(x - FIELD.x) < FIELD.w / 2 && Math.abs(z - FIELD.z) < FIELD.d / 2) return "Lapangan";
  if (Math.abs(x - PLAZA.x) < PLAZA.w / 2 && Math.abs(z - PLAZA.z) < PLAZA.d / 2) return "Pelataran Masjid";
  if (z < -560) return "Tabek Sarojo";
  if (z > 390 && x < 100) return "Ngarai Sianok";
  if (x > 345 && z > 40) return "Persawahan arah Kubu Parabek";
  if (nearestOn(KELOK, x, z).d < 16 && x > 180 && x < 320) return "Kelok Bambu";
  if (x < -90 && nearestOn(CLIFF, x, z).d < 28) return "Bibir Ngarai";
  return null;
}

/** Trees wherever there is room, thicker away from the houses. */
export const TREES: readonly (readonly [number, number, number])[] = (() => {
  const random = mulberry32(7);
  const trees: [number, number, number][] = [];
  for (let i = 0; i < 14000 && trees.length < (FEATURES.modern ? 1500 : 2100); i++) {
    const x = BOUNDS.minX - 60 + random() * (BOUNDS.maxX - BOUNDS.minX + 100);
    const z = BOUNDS.minZ - 40 + random() * (BOUNDS.maxZ - BOUNDS.minZ + 80);
    if (Math.abs(x - FIELD.x) < FIELD.w / 2 + 3 && Math.abs(z - FIELD.z) < FIELD.d / 2 + 3) continue;
    if (Math.abs(x - PLAZA.x) < PLAZA.w / 2 + 2 && Math.abs(z - PLAZA.z) < PLAZA.d / 2 + 2) continue;
    if (deckY(x, z) !== null || insideSolid(x, z, 2.5) || roadDistance(x, z).d < 4.5 || within(SAWAH, x, z, 4) || within(PONDS, x, z, 2)) continue;
    trees.push([x, z, 0.7 + random() * 0.8]);
  }
  return trees;
})();

/** Bamboo along the rim of the gorge and on both banks of the bend. */
export const BAMBOO: readonly (readonly [number, number, number])[] = (() => {
  const random = mulberry32(19);
  const clumps: [number, number, number][] = [];
  const along = (line: readonly Point[], every: number, offset: number, spread: number) => {
    for (let i = 1; i < line.length; i++) {
      const [[ax, az], [bx, bz]] = [line[i - 1], line[i]];
      const length = Math.hypot(bx - ax, bz - az);
      for (let t = 0; t < length; t += every) {
        const side = random() < 0.5 ? -1 : 1;
        const out = side * (offset + random() * spread);
        const x = ax + ((bx - ax) * t) / length - ((bz - az) / length) * out;
        const z = az + ((bz - az) * t) / length + ((bx - ax) / length) * out;
        if (x < BOUNDS.minX - 30 || z < BOUNDS.minZ - 40 || z > BOUNDS.maxZ + 40) continue;
        if (insideSolid(x, z, 3) || roadDistance(x, z).d < 5 || within(SAWAH, x, z, 3)) continue;
        clumps.push([x, z, 0.8 + random() * 0.6]);
      }
    }
  };
  along(CLIFF, 7, 0, 10);
  along(KELOK, 3, 8, 10);
  return clumps;
})();
