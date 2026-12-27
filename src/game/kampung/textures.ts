/**
 * Tiling material pictures worked out at start-up, so nothing is downloaded.
 * RGB multiplies the model's own colour (128 leaves it unchanged), A is height.
 */
import * as THREE from "three";

const SIZE = 256;
const hash = (i: number, j: number) => {
  const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
/** The random corners of each lattice, worked out once: they are read millions of times. */
const lattices = new Map<number, Float64Array>();
function lattice(cells: number) {
  let all = lattices.get(cells);
  if (!all) {
    all = new Float64Array(cells * cells);
    for (let q = 0; q < cells; q++) for (let p = 0; p < cells; p++) all[q * cells + p] = hash(p, q);
    lattices.set(cells, all);
  }
  return all;
}
const wrap = (p: number, cells: number) => ((p % cells) + cells) % cells;
/** Value noise that repeats every `cells` across the tile. u and v run 0..1. */
function noise(u: number, v: number, cells: number) {
  const x = u * cells;
  const y = v * cells;
  const i = Math.floor(x);
  const j = Math.floor(y);
  const a = (x - i) * (x - i) * (3 - 2 * (x - i));
  const b = (y - j) * (y - j) * (3 - 2 * (y - j));
  const all = lattice(cells);
  const [p0, p1] = [wrap(i, cells), wrap(i + 1, cells)];
  const [q0, q1] = [wrap(j, cells) * cells, wrap(j + 1, cells) * cells];
  const top = all[q0 + p0] + (all[q0 + p1] - all[q0 + p0]) * a;
  return top + (all[q1 + p0] + (all[q1 + p1] - all[q1 + p0]) * a - top) * b;
}
const fbm = (u: number, v: number, cells: number) => noise(u, v, cells) * 0.55 + noise(u, v, cells * 3) * 0.3 + noise(u, v, cells * 9) * 0.15;
const step = (a: number, b: number, x: number) => Math.min(1, Math.max(0, (x - a) / (b - a)));

type Paint = (u: number, v: number) => [r: number, g: number, b: number, height: number];

const PAINTS = {
  /** 3 m of rendered wall: blotches, water stains, pits and hairline cracks. */
  plaster: (u, v) => {
    const mottle = 0.86 + fbm(u, v, 5) * 0.28;
    const stain = step(0.55, 0.85, noise(u, v * 0.25, 14)) * noise(u, v, 3);
    const crack = 1 - step(0.004, 0.014, Math.abs(fbm(u + 0.37, v, 4) - 0.5));
    const broken = crack * step(0.56, 0.68, noise(u, v, 5));
    const pit = step(0.78, 0.9, noise(u, v, 96));
    const k = mottle * (1 - stain * 0.22) * (1 - broken * 0.4) * (1 - pit * 0.18);
    return [k, k * (1 - stain * 0.02), k * (1 - stain * 0.08), 0.5 + fbm(u, v, 32) * 0.4 - broken * 0.45 - pit * 0.3];
  },
  /** 1.52 m of eight weatherboards with grain, gaps and nail heads. */
  boards: (u, v) => {
    const row = Math.floor(v * 8);
    const f = v * 8 - row;
    const grain = noise(u + hash(row, 1), v * 8, 6) * 0.5 + noise(u * 0.25 + hash(row, 2), v, 128) * 0.5;
    const gap = 1 - step(0.02, 0.12, f);
    const nail = step(0.9, 1, 1 - Math.hypot((((u + hash(row, 3)) * 2) % 1) - 0.5, (f - 0.6) * 0.25) * 25);
    const k = (0.78 + grain * 0.4) * (0.85 + hash(row, 4) * 0.3) * (1 - gap * 0.6) * (1 - nail * 0.5);
    return [k, k * 0.98, k * 0.95, gap ? 0.05 : 0.35 + f * 0.4 + grain * 0.2];
  },
  /** 1.6 m of corrugated sheet: eight ridges, rust and screw heads. */
  sheet: (u, v) => {
    const ridge = Math.sin(u * 8 * Math.PI * 2) * 0.5 + 0.5;
    const rust = step(0.52, 0.78, fbm(u, v * 0.6, 6));
    const k = (0.86 + ridge * 0.22) * (0.92 + noise(u, v, 64) * 0.16);
    const screw = ridge > 0.95 && Math.abs(((v * 3) % 1) - 0.5) < 0.02 ? 0.5 : 1;
    return [k * screw * (1 + rust * 0.05), k * screw * (1 - rust * 0.3), k * screw * (1 - rust * 0.48), 0.15 + ridge * 0.7];
  },
  /** 2 m of paving blocks with sandy joints. */
  paving: (u, v) => {
    const row = Math.floor(v * 16);
    const x = u * 8 + (row % 2) * 0.5;
    const [fx, fy] = [x - Math.floor(x), v * 16 - row];
    const edge = step(0.02, 0.09, Math.min(fx, 1 - fx)) * step(0.04, 0.18, Math.min(fy, 1 - fy));
    const k = (0.68 + hash(Math.floor(x) % 8, row) * 0.34 + (noise(u, v, 80) - 0.5) * 0.25) * (0.68 + edge * 0.32);
    return [k, k, k * 0.98, 0.15 + edge * 0.6 + noise(u, v, 40) * 0.15];
  },
  /** 2.5 m of worn asphalt: chippings, patches and cracks. */
  asphalt: (u, v) => {
    const chip = noise(u, v, 128);
    const patch = fbm(u, v, 3);
    const crack = (1 - step(0.004, 0.016, Math.abs(fbm(u, v + 0.21, 5) - 0.5))) * step(0.5, 0.62, noise(u, v, 4));
    const k = (0.58 + chip * 0.45 + step(0.8, 0.95, chip) * 0.35) * (0.84 + patch * 0.32) * (1 - crack * 0.45);
    return [k, k, k, 0.3 + chip * 0.5 - crack * 0.3];
  },
  /** 3 m of ground: grass blades over soil, with stones showing through. */
  ground: (u, v) => {
    const blade = noise(u * 1, v, 96) * 0.55 + noise(u, v, 48) * 0.45;
    const clump = fbm(u, v, 6);
    const bare = step(0.6, 0.74, fbm(u + 0.5, v + 0.5, 4));
    const stone = step(0.8, 0.9, noise(u, v, 40)) * bare;
    const k = (0.45 + blade * 0.9) * (0.75 + clump * 0.5);
    const mix = (a: number, b: number) => a + (b - a) * bare;
    return [mix(k * 1.04, k * 1.45) + stone * 0.3, mix(k, k * 0.82) + stone * 0.4, mix(k * 0.82, k * 0.7) + stone * 0.5, blade * 0.7 + clump * 0.2 + stone * 0.4];
  },
} satisfies Record<string, Paint>;

export type TextureName = keyof typeof PAINTS;

let cache: Record<TextureName, THREE.DataTexture> | null = null;
export function materialTextures() {
  cache ??= Object.fromEntries(
    Object.entries(PAINTS).map(([name, paint]) => {
      const data = new Uint8Array(SIZE * SIZE * 4);
      for (let y = 0; y < SIZE; y++) {
        for (let x = 0; x < SIZE; x++) {
          const [r, g, b, h] = paint(x / SIZE, y / SIZE);
          data.set([r, g, b].map((c) => Math.min(255, Math.max(0, c * 128))).concat(Math.min(255, Math.max(0, h * 255))), (y * SIZE + x) * 4);
        }
      }
      const texture = new THREE.DataTexture(data, SIZE, SIZE);
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
      texture.magFilter = THREE.LinearFilter;
      texture.minFilter = THREE.LinearMipmapLinearFilter;
      texture.generateMipmaps = true;
      texture.anisotropy = 8;
      texture.needsUpdate = true;
      return [name, texture];
    }),
  ) as Record<TextureName, THREE.DataTexture>;
  return cache;
}
