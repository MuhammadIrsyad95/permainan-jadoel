/** The height of the land, in metres above the mosque yard. One grid serves drawing, walking and placing. */
import { BRIDGE, BUILDINGS, CLIFF, RIVER, ROADS } from "../../config/guguak";

export type Point = readonly [number, number];

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const smooth = (t: number) => {
  const k = clamp(t, 0, 1);
  return k * k * (3 - 2 * k);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Nearest point of a line. */
export function nearestOn(line: readonly Point[], x: number, z: number): { d: number; x: number; z: number } {
  let best = { d: Infinity, x, z };
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1];
    const ex = line[i][0] - ax;
    const ez = line[i][1] - az;
    const t = clamp(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1), 0, 1);
    const d = Math.hypot(ax + ex * t - x, az + ez * t - z);
    if (d < best.d) best = { d, x: ax + ex * t, z: az + ez * t };
  }
  return best;
}

/** The road that bends between bamboo banks on the way to the rice fields. */
export const KELOK: readonly Point[] = [[141, 28], [190, 63], [194, 67], [238, 96], [259, 100], [285, 85], [312, 64], [324, 66]];

export const GORGE_FLOOR = -48;

// Open elevation data, one reading each 100 m, x -100..600 (columns) and z -800..600 (rows). Rough (about 90 m).
const RAW = [
  [935, 934, 937, 951, 950, 936, 886, 916],
  [949, 950, 950, 951, 956, 955, 909, 881],
  [961, 955, 952, 955, 956, 959, 922, 921],
  [958, 960, 960, 956, 959, 947, 928, 939],
  [946, 953, 951, 955, 957, 954, 929, 922],
  [962, 955, 959, 952, 959, 961, 937, 909],
  [955, 953, 958, 953, 965, 971, 949, 926],
  [955, 955, 953, 954, 962, 971, 952, 949],
  [957, 954, 955, 955, 959, 965, 948, 955],
  [956, 955, 956, 959, 967, 959, 949, 949],
  [948, 961, 959, 964, 970, 956, 948, 947],
  [932, 951, 961, 966, 964, 953, 948, 947],
  [925, 950, 975, 982, 968, 952, 949, 949],
  [942, 945, 937, 947, 949, 951, 953, 953],
  [947, 936, 949, 952, 951, 953, 955, 955],
];
// Tree canopies make the readings bumpy: average neighbours.
const SMOOTH = RAW.map((row, j) =>
  row.map((_, i) => {
    let sum = 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) sum += RAW[clamp(j + dj, 0, RAW.length - 1)][clamp(i + di, 0, row.length - 1)];
    return sum / 9;
  }),
);

function coarse(x: number, z: number) {
  const u = clamp((x + 100) / 100, 0, SMOOTH[0].length - 1.001);
  const v = clamp((z + 800) / 100, 0, SMOOTH.length - 1.001);
  const [i, j] = [Math.floor(u), Math.floor(v)];
  return mix(mix(SMOOTH[j][i], SMOOTH[j][i + 1], u - i), mix(SMOOTH[j + 1][i], SMOOTH[j + 1][i + 1], u - i), v - j);
}
const YARD = coarse(0, 0);
const plateau = (x: number, z: number) => clamp((coarse(x, z) - YARD) * 0.7, -3, 12);

/** West of the mapped cliff line. */
const GORGE: readonly Point[] = [...CLIFF, [106, 900], [-1200, 900], [-1200, CLIFF[0][1]]];
export function inGorge(x: number, z: number) {
  let inside = false;
  for (let i = 0, j = GORGE.length - 1; i < GORGE.length; j = i++) {
    const [ax, az] = GORGE[i];
    const [bx, bz] = GORGE[j];
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
  }
  return inside;
}

/** The same distance as nearestOn(), without the point: the land asks this hundreds of thousands of times. */
export function lineGap(line: readonly Point[], x: number, z: number): number {
  let best = Infinity;
  for (let i = 1; i < line.length; i++) {
    const ax = line[i - 1][0];
    const az = line[i - 1][1];
    const ex = line[i][0] - ax;
    const ez = line[i][1] - az;
    let t = ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1);
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const dx = ax + ex * t - x;
    const dz = az + ez * t - z;
    const d = dx * dx + dz * dz;
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}

/** Every building that keeps the ground level, with how far round it that reaches. */
const LEVEL = BUILDINGS.filter((b) => b[0] > -300).map((b) => [b[0], b[1], Math.hypot(b[2], b[3]) / 2 + 8] as const);

/** Ground that stays level: anything built on, and the roads that lead to the bridge. */
const built = (x: number, z: number) => {
  for (const [bx, bz, r] of LEVEL) if (bx - x < r && x - bx < r && bz - z < r && z - bz < r && Math.hypot(bx - x, bz - z) < r) return true;
  return false;
};

const [NORTH_END, SOUTH_END] = BRIDGE;
/** How far along the bridge (0 village end, 1 far end) and how far to the side. */
function onSpan(x: number, z: number) {
  const ex = SOUTH_END[0] - NORTH_END[0];
  const ez = SOUTH_END[1] - NORTH_END[1];
  const t = ((x - NORTH_END[0]) * ex + (z - NORTH_END[1]) * ez) / (ex * ex + ez * ez);
  const d = Math.abs((x - NORTH_END[0]) * ez - (z - NORTH_END[1]) * ex) / Math.hypot(ex, ez);
  return { t, d };
}
const approach = (x: number, z: number) => {
  const { t } = onSpan(x, z);
  return (t < 0.04 || t > 0.96) && ROADS.some(([, p]) => lineGap(p, x, z) < 12);
};

const hash = (i: number, j: number) => {
  const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
function noise(x: number, z: number) {
  const [i, j] = [Math.floor(x), Math.floor(z)];
  const [u, v] = [smooth(x - i), smooth(z - j)];
  return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v);
}
/** Rolling unevenness with sharp-bottomed gullies, in metres. */
function erosion(x: number, z: number) {
  const roll = noise(x / 46, z / 46) - 0.5 + (noise(x / 21, z / 21) - 0.5) * 0.5;
  const gully = 1 - Math.abs(noise(x / 27 + 11, z / 27 + 5) * 2 - 1);
  return roll * 3.4 - gully * gully * gully * 1.6;
}

function raw(x: number, z: number): number {
  let h = plateau(x, z);
  const span = onSpan(x, z);
  // The ravine under the bridge is cut even where the mapped cliff line passes to one side.
  const under = span.t > 0.1 && span.t < 0.9 && span.d < 45;
  if ((under || inGorge(x, z)) && !built(x, z) && !approach(x, z)) {
    let river = { d: Infinity, x, z };
    for (const line of RIVER) {
      const near = nearestOn(line, x, z);
      if (near.d < river.d) river = near;
    }
    const drop = under ? 1 : smooth((lineGap(CLIFF, x, z) - 3) / 34);
    h = river.d < 20 ? GORGE_FLOOR : mix(h, GORGE_FLOOR, drop);
    // The far wall climbs back towards Koto Gadang.
    if (x < river.x && river.d > 40) h = mix(GORGE_FLOOR, -4, smooth((river.d - 40) / 70));
    return under ? Math.min(h, GORGE_FLOOR + 14 * smooth(Math.abs(span.t - 0.5) * 3 - 0.5)) : h;
  }
  const bend = lineGap(KELOK, x, z);
  if (bend > 9 && bend < 30 && !built(x, z) && ROADS.every(([, p]) => lineGap(p, x, z) > 9)) {
    h += 7 * smooth((bend - 9) / 5) * (1 - smooth((bend - 20) / 10));
    h += erosion(x * 2, z * 2) * 0.7;
  }
  if (!built(x, z)) {
    let clear = Infinity;
    for (const [, p] of ROADS) clear = Math.min(clear, lineGap(p, x, z));
    if (clear > 14) h += erosion(x, z) * smooth((clear - 14) / 16);
  }
  return h;
}

/** The mesh and the walking height both read this grid, so feet meet the ground. */
export const GRID = { step: 8, minX: -448, minZ: -840, cols: 127, rows: 187 } as const;

let cache: Float32Array | null = null;
export function heights(): Float32Array {
  if (!cache) {
    cache = new Float32Array(GRID.cols * GRID.rows);
    for (let j = 0; j < GRID.rows; j++) {
      for (let i = 0; i < GRID.cols; i++) cache[j * GRID.cols + i] = raw(GRID.minX + i * GRID.step, GRID.minZ + j * GRID.step);
    }
  }
  return cache;
}

/** Height and steepness of the land, matching the mesh's triangles. */
export function land(x: number, z: number): { y: number; slope: number } {
  const all = heights();
  const u = clamp((x - GRID.minX) / GRID.step, 0, GRID.cols - 1.001);
  const v = clamp((z - GRID.minZ) / GRID.step, 0, GRID.rows - 1.001);
  const [i, j] = [Math.floor(u), Math.floor(v)];
  const [fx, fz] = [u - i, v - j];
  const at = j * GRID.cols + i;
  const [a, b, c, d] = [all[at], all[at + 1], all[at + GRID.cols], all[at + GRID.cols + 1]];
  const upper = fx + fz <= 1;
  const y = upper ? a + (b - a) * fx + (c - a) * fz : d + (c - d) * (1 - fx) + (b - d) * (1 - fz);
  const gx = (upper ? b - a : d - c) / GRID.step;
  const gz = (upper ? c - a : d - b) / GRID.step;
  return { y, slope: Math.hypot(gx, gz) };
}

export const BRIDGE_HALF = 1.8;
let ends: [number, number] | null = null;

/** The deck height at a point on the bridge, or null off it. A little sag, as such bridges have. */
export function deckY(x: number, z: number): number | null {
  const { t, d } = onSpan(x, z);
  if (t < 0 || t > 1 || d > BRIDGE_HALF) return null;
  ends ??= [land(NORTH_END[0], NORTH_END[1]).y, land(SOUTH_END[0], SOUTH_END[1]).y];
  return mix(ends[0], ends[1], t) - 1.6 * Math.sin(Math.PI * t);
}

/** What the feet stand on: the bridge deck where there is one, the land elsewhere. */
export function ground(x: number, z: number): { y: number; slope: number } {
  const deck = deckY(x, z);
  return deck === null ? land(x, z) : { y: deck, slope: 0 };
}

export const groundY = (x: number, z: number) => ground(x, z).y;
