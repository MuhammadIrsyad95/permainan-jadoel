/**
 * Minangkabau scenery: rumah gadang with their gonjong roofs, rangkiang (rice
 * barns), mountains and rice fields. All of it goes into the village's single
 * merged mesh, well outside the playing field.
 */
import * as THREE from "three";
import type { Builder } from "./builder";

type Vec3 = [number, number, number];

const WOOD = "#7a4326";
const WOOD_DARK = "#4a2716";
const CARVED_RED = "#9c2f22";
const GOLD = "#d9a13b";
const IJUK = "#3b302b";
const STONE = "#9b948a";

/**
 * The bagonjong roof: a saddle whose ridge sags in the middle and sweeps up to
 * a point at each end, like buffalo horns. Sits with its eaves at y = 0.
 */
function gonjongGeometry(length: number, depth: number, rise: number, horn: number): THREE.BufferGeometry {
  const steps = 18;
  const rings: { ridge: Vec3; front: Vec3; back: Vec3 }[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * 2 - 1; // -1 … 1 along the house
    const tip = Math.pow(Math.abs(t), 3.2);
    const x = (t * length) / 2;
    const ridge = rise * 0.5 + tip * horn;
    // The eaves curl up to meet the ridge, closing each horn to a point.
    const eave = tip * (rise * 0.5 + horn) * Math.pow(Math.abs(t), 4);
    const half = (depth / 2) * Math.max(0, 1 - Math.pow(Math.abs(t), 4));
    rings.push({ ridge: [x, ridge, 0], front: [x, eave, half], back: [x, eave, -half] });
  }
  const points: number[] = [];
  const quad = (a: Vec3, b: Vec3, c: Vec3, d: Vec3) => points.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (let i = 0; i < steps; i++) {
    const p = rings[i];
    const n = rings[i + 1];
    quad(p.front, n.front, n.ridge, p.ridge);
    quad(n.back, p.back, p.ridge, n.ridge);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  return geometry;
}

function gonjong(b: Builder, length: number, depth: number, rise: number, horn: number, color: string, p: Vec3, finials: boolean) {
  b.add(gonjongGeometry(length, depth, rise, horn), color, { p });
  if (!finials) return;
  for (const side of [-1, 1]) {
    b.cone(0.07, 0.7, GOLD, { p: [p[0] + (side * length) / 2, p[1] + rise * 0.5 + horn + 0.28, p[2]], r: [0, 0, -side * 0.35] }, 5);
  }
}

/** A carved, stilted big house. About 11 wide and 7 tall at scale 1, facing +z. */
export function rumahGadang(b: Builder) {
  // Stilts
  for (let i = -4; i <= 4; i++) {
    for (const z of [-1.5, 1.5]) b.cylinder(0.12, 0.14, 1.4, WOOD_DARK, { p: [i * 1.1, 0.7, z] }, 6);
  }
  b.box([10, 0.2, 3.8], WOOD_DARK, { p: [0, 1.45, 0] });
  // Walls lean outwards towards the ends, as on a real rumah gadang.
  b.box([8.8, 2.1, 3.3], WOOD, { p: [0, 2.6, 0] });
  for (const side of [-1, 1]) b.box([0.9, 2.1, 3.3], WOOD, { p: [side * 4.62, 2.65, 0], r: [0, 0, -side * 0.12] });

  // Carved bands and windows
  b.box([10.1, 0.22, 3.42], CARVED_RED, { p: [0, 1.75, 0] });
  b.box([10.1, 0.22, 3.42], CARVED_RED, { p: [0, 3.55, 0] });
  b.box([10.15, 0.06, 3.46], GOLD, { p: [0, 1.9, 0] });
  b.box([10.15, 0.06, 3.46], GOLD, { p: [0, 3.4, 0] });
  for (const x of [-4, -2.7, -1.4, 1.4, 2.7, 4]) {
    b.box([0.72, 0.98, 0.06], GOLD, { p: [x, 2.62, 1.67] });
    b.box([0.56, 0.84, 0.08], "#2c1a12", { p: [x, 2.62, 1.68] });
  }

  // Door, its own small gonjong porch and the steps
  b.box([1.1, 1.75, 0.1], CARVED_RED, { p: [0, 2.45, 1.7] });
  b.box([0.84, 1.55, 0.12], "#2c1a12", { p: [0, 2.35, 1.72] });
  for (const x of [-0.95, 0.95]) b.cylinder(0.09, 0.1, 3.5, WOOD_DARK, { p: [x, 1.75, 3] }, 6);
  b.group({ p: [0, 0, 2.55], r: [0, Math.PI / 2, 0] }, () => gonjong(b, 2.9, 2.5, 0.8, 0.95, IJUK, [0, 3.5, 0], true));
  for (let i = 0; i < 5; i++) b.box([1.4, 0.13, 0.34], STONE, { p: [0, 0.14 + i * 0.28, 3.6 - i * 0.34] });

  // Stacked roofs: a long one, then two shorter ones rising above the middle.
  gonjong(b, 12.6, 4.8, 1.8, 2.1, IJUK, [0, 3.65, 0], true);
  gonjong(b, 8.2, 3.2, 1.6, 2.0, "#46382f", [0, 4.25, 0], true);
  gonjong(b, 4.4, 2, 1.3, 1.7, IJUK, [0, 5.05, 0], true);
}

/** A rice barn: small, narrow at the foot, with its own gonjong roof. */
export function rangkiang(b: Builder) {
  for (const x of [-0.6, 0.6]) {
    for (const z of [-0.45, 0.45]) b.cylinder(0.08, 0.1, 1, WOOD_DARK, { p: [x, 0.5, z] }, 6);
  }
  b.cylinder(1.05, 0.78, 1.5, WOOD, { p: [0, 1.75, 0] }, 4);
  b.box([1.6, 0.14, 1.2], CARVED_RED, { p: [0, 2.45, 0] });
  b.box([0.34, 0.44, 0.06], GOLD, { p: [0, 1.85, 0.7] });
  gonjong(b, 3, 1.8, 0.8, 1.05, IJUK, [0, 2.5, 0], true);
}

/** Rumah gadang far away, only their shape against the haze. */
export function distantGadang(b: Builder) {
  const shade = "#6b4a55";
  b.box([6.5, 2.4, 2], shade, { p: [0, 1.2, 0] });
  gonjong(b, 9, 3.2, 1.6, 2, shade, [0, 2.3, 0], false);
  gonjong(b, 4.8, 2, 1.2, 1.6, shade, [0, 3.4, 0], false);
}

/** Two mountains to the north, in the spirit of Marapi and Singgalang. */
export function mountains(b: Builder) {
  b.cone(27, 24, "#55648a", { p: [-24, 7, -68] }, 14);
  b.cone(21, 18, "#65759a", { p: [18, 5, -70] }, 12);
  b.cone(16, 13, "#5d7d73", { p: [44, 3, -54] }, 10);
}

const PADDY = ["#8cc63f", "#a8d24a", "#6fb23c", "#c3d457"];

/** A patch of terraced paddies with their earth ridges, stepping up away from +z. */
export function sawah(b: Builder) {
  for (let row = 0; row < 3; row++) {
    for (let i = -2; i <= 2; i++) {
      const x = i * 5.2 + (row % 2) * 2;
      const z = -row * 4.1;
      const height = 0.25 + row * 0.8;
      b.box([4.9, height, 3.8], PADDY[(i + 2 + row * 3) % PADDY.length], { p: [x, height / 2, z] });
      b.box([5.1, 0.18, 0.22], "#8a6a3c", { p: [x, height, z + 1.98] });
    }
  }
}
