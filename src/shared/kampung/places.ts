/**
 * The landmarks, where they stand and how sure that is, and which mapped
 * footprints they take the place of. Pure, so it can be tested.
 */
import { BRIDGE, BUILDINGS, LANDMARKS, ROADS, type Rect } from "../../config/guguak";
import { FITTED, onRoadBy, fit, type Block } from "./houses";
import { beside, onRect, overlapArea, type Side } from "./shapes";
import { nearestOn, type Point } from "./terrain";

export { onRect };

/**
 * verified: position from the open map or a named map point matched by what the street photographs show.
 * approximate: seen, but placed or shaped by estimate. unverified: known to exist, location a guess.
 */
export type Accuracy = "verified" | "approximate" | "unverified";

/** The football field beside SD 16, west of the road. */
export const FIELD = { x: 12, z: -448, w: 52, d: 42 } as const;
/** The paved yard north of Masjid Rambuti. */
export const PLAZA = { x: -6, z: -34, w: 34, d: 30 } as const;

const taken = new Set<number>();
const blocksOf = (building: number) => FITTED.blocks.filter((b) => b.building === building);

/** The largest part of a mapped building near a point, or a small one of our own when the map has none. */
function claim(x: number, z: number, w = 9, d = 7): Rect {
  let best = -1;
  let gap = 30;
  BUILDINGS.forEach((b, i) => {
    const k = Math.hypot(b[0] - x, b[1] - z);
    if (k < gap && !taken.has(i)) [best, gap] = [i, k];
  });
  if (best < 0) return [x, z, w, d, 0];
  taken.add(best);
  const parts = blocksOf(best).map((b) => b.rect);
  return parts.reduce((a, b) => (b[2] * b[3] > a[2] * a[3] ? b : a));
}

export const SPOTS = {
  walinagari: claim(-9, -37),
  tabek: claim(220, -658, 18, 16),
  mushala: claim(184, -287),
  surau: claim(368, 231),
  posyandu: claim(222, -742, 6, 5),
} as const;

/** The school by the field: every building round its map point, drawn in its green and red. */
export const SCHOOL: readonly Rect[] = BUILDINGS.flatMap((b, i) => {
  if (taken.has(i) || Math.hypot(b[0] - 26, b[1] + 392) >= 34) return [];
  taken.add(i);
  return blocksOf(i).map((p) => p.rect);
});

/** The mosque turned so its front, with the two stairs, looks north to the yard. */
// Drawn in where the mapped outline's bounding box would reach onto the road.
export const MOSQUE: Rect = fit([LANDMARKS.masjid[0], LANDMARKS.masjid[1], LANDMARKS.masjid[3], LANDMARKS.masjid[2], LANDMARKS.masjid[4] - Math.PI / 2], (r) => onRoadBy(r, 0.1) <= 0)!;

/** The tall open tower beside the mosque. */
export const MINARET: Rect = [...onRect(MOSQUE, MOSQUE[2] / 2 + 2.6, MOSQUE[3] / 2 - 7), 3.4, 3.4, MOSQUE[4]] as unknown as Rect;

/** Distance to the nearest road, the way to it, and that road's half width. */
export function roadAt(x: number, z: number) {
  let best = { d: Infinity, x, z, half: 2 };
  for (const [width, points] of ROADS) {
    const near = nearestOn(points, x, z);
    if (near.d < best.d) best = { ...near, half: width / 2 };
  }
  return best;
}

/** A footprint turned so that its +z looks at the road. */
export function facing([x, z, w, d, turn]: Rect): Rect {
  const road = roadAt(x, z);
  const dx = road.x - x;
  const dz = road.z - z;
  const lx = dx * Math.cos(turn) - dz * Math.sin(turn);
  const lz = dx * Math.sin(turn) + dz * Math.cos(turn);
  if (Math.abs(lz) / d >= Math.abs(lx) / w) return [x, z, w, d, lz >= 0 ? turn : turn + Math.PI];
  return [x, z, d, w, turn + (lx >= 0 ? Math.PI / 2 : -Math.PI / 2)];
}

/** The bench in front of the lapau, to sit on. */
export const LAPAU: Rect = fit(facing(LANDMARKS.lapau), (r) => onRoadBy(r, 0.1) <= 0)!;
export const BENCH: Point = onRect(LAPAU, 0, LAPAU[3] / 2 + 1.1);

const grow = ([x, z, w, d, turn]: Rect, by: number): Rect => [x, z, w + by * 2, d + by * 2, turn];

/** Ground our own models stand on, roofs, steps and benches included. */
export const RESERVED: readonly Rect[] = [
  grow(MOSQUE, 0.8),
  grow(MINARET, 0.4),
  [FIELD.x, FIELD.z, FIELD.w + 1, FIELD.d + 1, 0],
  [...onRect(LAPAU, 0, 1.2), LAPAU[2] + 1.6, LAPAU[3] + 3.4, LAPAU[4]] as unknown as Rect,
  grow(LANDMARKS.toko, 0.8),
  ...Object.values(SPOTS).map((r) => grow(r, 0.6)),
  ...SCHOOL.map((r) => grow(r, 0.3)),
];

/** Buildings one of our models stands for: most of their ground is already taken. */
export const REPLACED: number[] = [];
const rooms: Block[] = FITTED.blocks.flatMap((block) => {
  if (taken.has(block.building)) return [];
  const [, , w, d] = block.rect;
  const covered = RESERVED.reduce((sum, r) => sum + overlapArea(block.rect, r), 0);
  const rect = covered > w * d * 0.55 ? null : fit(block.rect, (p) => RESERVED.every((r) => overlapArea(p, r) < 0.02));
  if (rect) return [{ ...block, rect }];
  REPLACED.push(block.building);
  return [];
});

/** Ordinary houses, as solid rectangles. */
export const HOUSES: readonly Rect[] = rooms.map((r) => r.rect);

/** Rectangles filed by square, to ask what is near. */
function filed() {
  const cells = new Map<string, { rect: Rect; building: number }[]>();
  return {
    add(rect: Rect, building: number) {
      const key = `${Math.floor(rect[0] / 40)},${Math.floor(rect[1] / 40)}`;
      (cells.get(key) ?? cells.set(key, []).get(key)!).push({ rect, building });
    },
    free(rect: Rect, own: number) {
      const [i, j] = [Math.floor(rect[0] / 40), Math.floor(rect[1] / 40)];
      for (let a = i - 1; a <= i + 1; a++) {
        for (let b = j - 1; b <= j + 1; b++) {
          for (const other of cells.get(`${a},${b}`) ?? []) if (other.building !== own && overlapArea(rect, other.rect) > 0.02) return false;
        }
      }
      return true;
    },
  };
}

const walls = filed();
for (const { rect, building } of rooms) walls.add(rect, building);
for (const rect of RESERVED) walls.add(rect, -1);
/** Porches and fences already put down, which the next house keeps off. */
const extras = filed();

/** Up to three stalls by the mosque yard, only where no mapped building or road is in the way. */
export const KIOSKS: Rect[] = [];
for (let out = 0; out <= 30 && KIOSKS.length < 3; out += 2) {
  for (let dx = -18; dx <= 18 && KIOSKS.length < 3; dx += 3) {
    const k: Rect = [PLAZA.x + dx, PLAZA.z - 8 - out, 4, 3, 0];
    if (walls.free(grow(k, 0.6), -2) && onRoadBy(k, 0.4) <= 0 && extras.free(grow(k, 0.6), -2)) {
      KIOSKS.push(k);
      extras.add(grow(k, 0.3), -2);
    }
  }
}

export interface House {
  /** Turned to the road. */
  rect: Rect;
  building: number;
  /** The biggest part of its building, which gets the front door and terrace. */
  main: boolean;
  form: "hip" | "gable" | "two" | "stilt";
  /** Depth of the terrace across the front, or zero. */
  porch: number;
  /** How far the roof may hang over each side: front, right, back, left. */
  eaves: [number, number, number, number];
  /** Sides with air in front of them, not another part of the same building. */
  open: [boolean, boolean, boolean, boolean];
  fence: boolean;
}

/** A steady number 0..1 for a place, so a house looks the same every visit. */
export const chance = (x: number, z: number, salt: number) => {
  const v = Math.sin(x * 12.9898 + z * 78.233 + salt * 37.719) * 43758.5453;
  return v - Math.floor(v);
};

const largest = new Map<number, number>();
for (const { rect, building } of rooms) largest.set(building, Math.max(largest.get(building) ?? 0, rect[2] * rect[3]));
const parts = new Map<number, Rect[]>();
for (const { rect, building } of rooms) (parts.get(building) ?? parts.set(building, []).get(building)!).push(rect);

const SIDES: Side[] = [0, 1, 2, 3];

export const HOMES: readonly House[] = rooms.map(({ rect: raw, building }) => {
  const rect = facing(raw);
  const [x, z, w, d] = rect;
  const main = w * d >= largest.get(building)! - 0.01;
  const siblings = parts.get(building)!.filter((p) => p !== raw);
  const open = SIDES.map((k) => siblings.every((p) => overlapArea(beside(rect, k, 0.3, 0.6), p) < 0.05)) as House["open"];
  const clear = (area: Rect, verge = 0) => walls.free(area, building) && onRoadBy(area, verge) <= 0;
  // Twice the overhang, so that two neighbouring roofs do not meet.
  const eaves = SIDES.map((k) => (open[k] ? ([0.45, 0.35, 0.25, 0.15].find((o) => clear(beside(rect, k, o * 2, 1 + (2 * o) / (k % 2 ? d : w)), -o)) ?? 0) : 0)) as House["eaves"];
  // One look for all the parts of a building.
  const roll = chance(BUILDINGS[building][0], BUILDINGS[building][1], 1);
  let form: House["form"] = roll < 0.55 ? "hip" : roll < 0.82 ? "gable" : roll < 0.91 ? "two" : "stilt";
  if (form === "stilt" && !(main && !siblings.length && open[0] && clear(beside(rect, 0, 0.9, 0.3), 0.1))) form = "gable";
  let porch = 0;
  if (main && open[0] && form !== "stilt" && w >= 4.5 && chance(x, z, 2) < 0.62) {
    porch = [1.8, 1.5, 1.2].find((p) => clear(beside(rect, 0, p, 0.86), 0.1) && extras.free(beside(rect, 0, p, 0.86), building)) ?? 0;
    if (porch) extras.add(beside(rect, 0, porch, 0.86), building);
  }
  let fence = false;
  if (main && open[0] && w >= 6 && chance(x, z, 3) < 0.6) {
    const at = d / 2 + Math.max(porch, 1) + 0.7;
    const pieces = fenceAt(rect, at);
    fence = clear(beside(rect, 0, at - d / 2 + 0.15), 0.25) && pieces.every((p) => extras.free(p, building));
    if (fence) pieces.forEach((p) => extras.add(p, building));
  }
  return { rect, building, main, form, porch, eaves, open, fence };
});

/** Two lengths of fence either side of the gap for the gate. */
function fenceAt(rect: Rect, out: number): Rect[] {
  const length = rect[2] / 2 - 1.1;
  return [-1, 1].map((s) => [...onRect(rect, s * (1.1 + length / 2), out), length, 0.22, rect[4]] as unknown as Rect);
}

/** Yard fences. */
export const FENCES: readonly Rect[] = HOMES.filter((h) => h.fence).flatMap((h) => fenceAt(h.rect, h.rect[3] / 2 + Math.max(h.porch, 1) + 0.7));

/** Roofs one can stand under: they hide the player from a camera, but not stop a walker. */
export const CANOPIES: readonly Rect[] = [
  ...HOMES.filter((h) => h.porch).map((h) => beside(h.rect, 0, h.porch, 0.86)),
  [...onRect(LAPAU, 0, 0.3), LAPAU[2] + 1.4, LAPAU[3] + 2.4, LAPAU[4]] as unknown as Rect,
];

export interface Place {
  id: string;
  name: string;
  at: Point;
  status: Accuracy;
}

const mid = (a: Point, b: Point): Point => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

/** Names for the big map. Shops carry plain names; landmarks and roads their own. */
export const PLACES: readonly Place[] = [
  { id: "masjid", name: "Masjid Jami' Rambuti", at: [LANDMARKS.masjid[0], LANDMARKS.masjid[1]], status: "verified" },
  { id: "pelataran", name: "Pelataran & Kantor Wali Nagari", at: [PLAZA.x, PLAZA.z], status: "approximate" },
  { id: "lapau", name: "Lapau Kelok", at: [LANDMARKS.lapau[0], LANDMARKS.lapau[1]], status: "verified" },
  { id: "toko", name: "Toko Pakaian", at: [LANDMARKS.toko[0], LANDMARKS.toko[1]], status: "verified" },
  { id: "lapangan", name: "Lapangan", at: [FIELD.x, FIELD.z], status: "approximate" },
  { id: "sekolah", name: "SD Negeri 16", at: [24, -392], status: "approximate" },
  { id: "tabek", name: "Masjid Jami' Tabek Sarojo", at: [SPOTS.tabek[0], SPOTS.tabek[1]], status: "verified" },
  { id: "mushala", name: "Mushala", at: [SPOTS.mushala[0], SPOTS.mushala[1]], status: "approximate" },
  { id: "posyandu", name: "Posyandu", at: [SPOTS.posyandu[0], SPOTS.posyandu[1]], status: "approximate" },
  { id: "jembatan", name: "Jembatan Guranti", at: mid(BRIDGE[0], BRIDGE[1]), status: "verified" },
  { id: "kelok", name: "Kelok Bambu", at: [238, 96], status: "approximate" },
  { id: "sawah", name: "Persawahan arah Kubu Parabek", at: [420, 200], status: "approximate" },
  { id: "kolam", name: "Kolam", at: [350, 278], status: "approximate" },
  { id: "ngarai", name: "Bibir Ngarai Sianok", at: [-168, 4], status: "approximate" },
  { id: "surau", name: "Surau Sawah (Kubu Parabek)", at: [SPOTS.surau[0], SPOTS.surau[1]], status: "approximate" },
];
