/** Every shape in the village, built in code: unit pieces for instancing and merged one-offs. */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { BRIDGE, RIVER, ROADS } from "@/config/guguak";
import { Builder, seeded } from "@/game/environment/builder";
import { FEATURES } from "@/config/features";
import { onRoadBy } from "@/shared/kampung/houses";
import { FIELD, MOSQUE, PLAZA } from "@/shared/kampung/places";
import { GORGE_FLOOR, GRID, groundY, heights, land as landAt } from "@/shared/kampung/terrain";
import { KELOK, nearestOn } from "@/shared/kampung/terrain";
import { KELOK_WALLS, PONDS, SAWAH, type Plot } from "@/shared/kampung/world";

const merged = (draw: (b: Builder) => void) => {
  const b = new Builder();
  draw(b);
  return b.build();
};

/**
 * A hip (or, with a full ridge, gable) roof in strips of two shades, like
 * corrugated sheet, with a fascia and soffit for thickness and a capped ridge.
 * `rust` scatters browner sheets over it.
 */
function corrugated(ridge: number, rust = 0) {
  const position: number[] = [];
  const color: number[] = [];
  const random = seeded(71);
  const push = (tone: number[], ...points: number[][]) => {
    for (const p of points) {
      position.push(...p);
      color.push(...tone);
    }
  };
  const quad = (tone: number[], a: number[], b: number[], c: number[], d: number[]) => push(tone, a, b, c, a, c, d);
  const flat = (v: number) => [v, v, v];
  const mix = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * t);
  const corners = [[-0.5, 0, 0.5], [0.5, 0, 0.5], [0.5, 0, -0.5], [-0.5, 0, -0.5]];
  const [left, right] = [[-ridge / 2, 1, 0], [ridge / 2, 1, 0]];
  // Each face as an eave edge and the edge it climbs to.
  const faces = [
    [corners[0], corners[1], left, right],
    [corners[2], corners[3], right, left],
    [corners[1], corners[2], right, right],
    [corners[3], corners[0], left, left],
  ];
  faces.forEach(([a, b, c, d], k) => {
    const n = k < 2 ? 12 : 5;
    for (let i = 0; i < n; i++) {
      // Two courses of sheets up each face.
      for (const [from, to] of [[0, 0.52], [0.52, 1]]) {
        const shade = (i % 2 ? 1 : 0.86) * (k % 2 ? 0.93 : 1) * (from ? 0.97 : 1.03);
        const old = random() < rust ? [shade * 0.82, shade * 0.66, shade * 0.55] : flat(shade);
        const at = (u: number, up: number, lift = 0) => {
          const p = mix(mix(a, b, u), mix(c, d, u), up);
          return [p[0], p[1] + lift, p[2]];
        };
        const [u0, um, u1] = [i / n, (i + 0.5) / n, (i + 1) / n];
        quad(old, at(u0, from), at(um, from, 0.028), at(um, to, 0.028), at(u0, to));
        quad(old.map((v) => v * 0.88), at(um, from, 0.028), at(u1, from), at(u1, to), at(um, to, 0.028));
      }
    }
  });
  const drop = -0.11;
  const low = corners.map(([x, , z]) => [x, drop, z]);
  for (let i = 0; i < 4; i++) quad(flat(0.42), low[i], low[(i + 1) % 4], corners[(i + 1) % 4], corners[i]);
  quad(flat(0.5), low[0], low[3], low[2], low[1]);
  // Capping along the ridge and down the hips.
  const cap = (from: number[], to: number[]) => {
    const up = (p: number[], dx: number, dz: number) => [p[0] + dx, p[1] + 0.035, p[2] + dz];
    const [ex, ez] = [to[0] - from[0], to[2] - from[2]];
    const len = Math.hypot(ex, ez) || 1;
    const [nx, nz] = [(-ez / len) * 0.016, (ex / len) * 0.016];
    quad(flat(0.66), up(from, nx, nz), up(to, nx, nz), up(to, -nx, -nz), up(from, -nx, -nz));
  };
  if (ridge > 0) cap(left, right);
  if (ridge < 1) for (const [c, top] of [[corners[0], left], [corners[3], left], [corners[1], right], [corners[2], right]]) cap(c, top);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(color, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** Where each culm of a clump stands, and how tall it is. */
const bambooTops: [number, number, number][] = (() => {
  const r = seeded(29);
  return Array.from({ length: 7 }, () => [(r() - 0.5) * 1.4, (r() - 0.5) * 1.4, 4.5 + r() * 3]);
})();

/** [x, y, z, radius, cards] */
type Clump = [number, number, number, number, number];

/** Balls of leaf cards, lit as if each ball were round. */
function canopy(clumps: Clump[], card: number) {
  const r = seeded(53);
  const [position, normal, uv, color]: number[][] = [[], [], [], []];
  const [at, out, right, up] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (const [cx, cy, cz, radius, count] of clumps) {
    for (let i = 0; i < count; i++) {
      const [a, y] = [r() * 6.283, r() * 2 - 1];
      const flat = Math.sqrt(1 - y * y);
      out.set(Math.cos(a) * flat, y * 0.75, Math.sin(a) * flat);
      at.set(cx, cy, cz).addScaledVector(out, radius * (0.45 + r() * 0.55));
      right.set(r() - 0.5, r() - 0.5, r() - 0.5).normalize();
      up.crossVectors(right, out).normalize();
      right.crossVectors(up, out).normalize();
      // Darker underneath and deep inside.
      const shade = 0.62 + 0.38 * Math.max(0, out.y + 0.45);
      const corner = (u: number, v: number) => {
        position.push(at.x + (right.x * (u - 0.5) + up.x * (v - 0.5)) * card, at.y + (right.y * (u - 0.5) + up.y * (v - 0.5)) * card, at.z + (right.z * (u - 0.5) + up.z * (v - 0.5)) * card);
        normal.push(out.x, Math.max(0.15, out.y + 0.35), out.z);
        uv.push(u, v);
        color.push(shade, shade, shade);
      };
      for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) corner(u, v);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(color, 3));
  return geometry;
}

/** The footing that stands a little proud of a wall. */
const footing = () => merged((b) => b.box([1.015, 0.075, 1.015], "#8f8779", { p: [0, 0.12, 0] }));

/** A unit box whose four faces are cut into upright strips and rows of slightly different shades. */
function panelled(across: number, rows: number, spread: number, joints: boolean) {
  const position: number[] = [];
  const color: number[] = [];
  const random = seeded(joints ? 5 : 9);
  const corners = [[-0.5, 0.5], [0.5, 0.5], [0.5, -0.5], [-0.5, -0.5]];
  for (let k = 0; k < 4; k++) {
    const [a, b] = [corners[k], corners[(k + 1) % 4]];
    for (let i = 0; i < across; i++) {
      for (let j = 0; j < rows; j++) {
        const at = (u: number, v: number) => [a[0] + (b[0] - a[0]) * u, v, a[1] + (b[1] - a[1]) * u];
        const [u0, u1, v0, v1] = [i / across, (i + 1) / across, j / rows, (j + 1) / rows];
        // Boards alternate; plaster is blotched, and darker where the rain splashes.
        const shade = (joints ? (i % 2 ? 1 : 0.85) : 1 - random() * spread) * (j === 0 && !joints ? 0.9 : 1);
        position.push(...at(u0, v0), ...at(u1, v0), ...at(u1, v1), ...at(u0, v0), ...at(u1, v1), ...at(u0, v1));
        for (let n = 0; n < 6; n++) color.push(shade, shade, shade);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(color, 3));
  geometry.computeVertexNormals();
  return geometry;
}

const FRAME = "#f3eee0";
const TIMBER = "#7a4f30";

/** White pieces tinted per instance: walls and roofs one unit in size, fittings at their real size. */
export function unitPieces() {
  // Footing and a plastered wall over it.
  const wall = mergeGeometries([panelled(5, 4, 0.07, false), footing()], false);
  const plank = mergeGeometries([panelled(16, 1, 0, true), footing()], false);
  const roof = corrugated(0.5);
  const roofOld = corrugated(0.42, 0.22);
  const gable = corrugated(1, 0.08);
  // Fittings face +z and sit on the wall plane at z = 0, their foot at y = 0.
  const door = merged((b) => {
    b.box([1.14, 2.22, 0.06], FRAME, { p: [0, 1.11, 0.01] });
    b.box([0.92, 2.08, 0.05], TIMBER, { p: [0, 1.04, 0.04] });
    for (const x of [-0.53, 0.53]) b.box([0.12, 2.26, 0.16], FRAME, { p: [x, 1.13, 0.08] });
    b.box([1.18, 0.12, 0.16], FRAME, { p: [0, 2.2, 0.08] });
    b.box([1.5, 0.07, 0.42], "#8f897d", { p: [0, 2.36, 0.19], r: [0.16, 0, 0] });
    for (const y of [0.55, 1.5]) b.box([0.62, 0.66, 0.03], "#64401f", { p: [0, y, 0.065] });
    b.box([0.05, 0.14, 0.06], "#c9b26a", { p: [0.32, 1.05, 0.09] });
    b.box([1.5, 0.16, 0.42], "#a99e8c", { p: [0, 0.02, 0.2] });
    for (let i = 0; i < 4; i++) b.box([0.2, 0.2, 0.04], "#4a3a28", { p: [-0.36 + i * 0.24, 2.4, 0.02] });
  });
  const window = merged((b) => {
    b.box([1, 1.06, 0.02], "#2c3f48", { p: [0, 1.52, 0.012] });
    // A frame standing proud, two casements and the bars across them.
    for (const x of [-0.55, 0.55]) b.box([0.11, 1.28, 0.14], FRAME, { p: [x, 1.52, 0.07] });
    for (const y of [0.94, 2.1]) b.box([1.21, 0.11, 0.14], FRAME, { p: [0, y, 0.07] });
    b.box([0.09, 1.06, 0.07], FRAME, { p: [0, 1.52, 0.055] });
    b.box([1, 0.06, 0.05], FRAME, { p: [0, 1.78, 0.05] });
    for (const x of [-0.3, -0.15, 0.15, 0.3]) b.box([0.018, 1.06, 0.018], "#55595c", { p: [x, 1.52, 0.11] });
    b.box([1.42, 0.09, 0.24], "#a8a091", { p: [0, 0.84, 0.11] });
    b.box([1.5, 0.07, 0.36], "#8f897d", { p: [0, 2.24, 0.16], r: [0.18, 0, 0] });
    // Vent slats over the window.
    b.box([0.92, 0.26, 0.03], "#3c3228", { p: [0, 2.46, 0.015] });
    for (let i = 0; i < 2; i++) b.box([0.96, 0.04, 0.08], FRAME, { p: [0, 2.4 + i * 0.12, 0.04], r: [0.5, 0, 0] });
  });
  // Timber shutters, for the board houses.
  const shutter = merged((b) => {
    b.box([1.08, 1.2, 0.05], FRAME, { p: [0, 1.5, 0.01] });
    for (const x of [-0.25, 0.25]) {
      b.box([0.46, 1.06, 0.05], "#3f7a72", { p: [x, 1.5, 0.04] });
      for (let i = 0; i < 6; i++) b.box([0.36, 0.05, 0.03], "#2f5d57", { p: [x, 1.1 + i * 0.16, 0.075] });
    }
    b.box([1.24, 0.08, 0.14], TIMBER, { p: [0, 0.88, 0.06] });
  });
  const gutter = merged((b) => {
    b.box([1, 0.09, 0.12], "#8f9496");
    b.box([1, 0.02, 0.08], "#5f6466", { p: [0, 0.05, 0] });
  });
  const pipe = merged((b) => b.box([0.09, 1, 0.09], "#9aa0a2", { p: [0, 0.5, 0] }));
  // Across the front, depth 1: floor and step, timber posts and rail, a sheet lean-to.
  const porch = merged((b) => {
    b.box([1, 0.22, 1], "#b4a690", { p: [0, 0.03, 0.5] });
    for (const x of [-0.48, -0.16, 0.16, 0.48]) b.box([0.018, 2.5, 0.07], TIMBER, { p: [x, 1.35, 0.93] });
    b.box([1.04, 0.07, 1.04], "#c7c2b6", { p: [0, 2.66, 0.5], r: [0.17, 0, 0] });
    for (let i = 0; i < 12; i++) b.box([0.012, 0.03, 1.04], "#98948a", { p: [-0.5 + i / 11, 2.71, 0.5], r: [0.17, 0, 0] });
    for (const x of [-0.32, 0.32]) {
      b.box([0.31, 0.06, 0.05], TIMBER, { p: [x, 0.86, 0.93] });
      for (let i = -3; i <= 3; i++) b.box([0.008, 0.68, 0.035], "#caa77d", { p: [x + i * 0.042, 0.48, 0.93] });
    }
  });
  // A plastered terrace: round pillars, a flat slab with a tiled lip and a low wall.
  const terrace = merged((b) => {
    b.box([1, 0.26, 1], "#c9bfae", { p: [0, 0.05, 0.5] });
    for (const x of [-0.46, 0.46]) {
      b.cylinder(0.022, 0.026, 2.5, FRAME, { p: [x, 1.36, 0.9], s: [1, 1, 4] }, 8);
      b.box([0.06, 0.14, 0.2], "#cfc6b4", { p: [x, 0.24, 0.9] });
    }
    b.box([1.02, 0.16, 1.02], "#e6e0d0", { p: [0, 2.68, 0.5] });
    b.box([1.05, 0.12, 0.12], "#a6523f", { p: [0, 2.81, 0.98] });
    for (const x of [-0.31, 0.31]) b.box([0.26, 0.55, 0.09], "#e0d8c6", { p: [x, 0.44, 0.93] });
  });
  // A raised house: posts and a wooden stair, under walls that start a metre up.
  const stilt = merged((b) => {
    for (const x of [-0.47, 0, 0.47]) {
      for (const z of [-0.46, 0.46]) {
        b.box([0.035, 1.5, 0.05], "#6a5440", { p: [x, 0.3, z] });
        b.box([0.06, 0.16, 0.09], "#9b9180", { p: [x, -0.02, z] });
      }
    }
    for (let i = 0; i < 4; i++) b.box([0.16, 0.09, 0.1], "#8a6a45", { p: [0, 0.94 - i * 0.24, 0.53 + i * 0.075] });
  });
  // Masonry posts and iron bars, one unit long.
  const fence = merged((b) => {
    b.box([1, 0.34, 1], "#d6cfbe", { p: [0, 0.17, 0] });
    for (const x of [-0.48, 0.48]) {
      b.box([0.07, 1, 1.3], "#cbc3b0", { p: [x, 0.5, 0] });
      b.box([0.1, 0.08, 1.7], "#a69c88", { p: [x, 1.02, 0] });
    }
    for (let x = -0.4; x < 0.41; x += 0.1) b.box([0.014, 0.55, 0.3], "#3b3f42", { p: [x, 0.6, 0] });
    b.box([0.9, 0.04, 0.4], "#3b3f42", { p: [0, 0.82, 0] });
  });
  const tree = merged((b) => {
    b.cylinder(0.15, 0.3, 2.6, "#6d4a2f", { p: [0, 1.3, 0] }, 7);
    for (const [x, z, y] of [[0.5, 0.15, 2.9], [-0.45, -0.3, 3.0], [0.05, -0.1, 3.4]]) b.cylinder(0.05, 0.11, 1.4, "#6d4a2f", { p: [x * 0.7, y - 0.3, z * 0.7], r: [z * 0.8, 0, -x * 0.8] }, 5);
  });
  const leaves = canopy([[0, 3.5, 0, 1.45, 30], [0.95, 3.0, 0.3, 0.9, 12], [-0.85, 3.3, -0.45, 0.95, 12], [0.1, 4.4, -0.1, 0.9, 12]], 1.05);
  const tufts = canopy(bambooTops.map(([x, z, h]) => [x * 2.1, h - 0.4, z * 2.1, 0.75, 9] as Clump), 0.75);
  // A fruit tree: rounder, lower, dotted with fruit.
  const fruit = merged((b) => {
    b.cylinder(0.12, 0.2, 1.6, "#7a5536", { p: [0, 0.8, 0] }, 5);
    b.blob(1.25, "#3f7a3a", { p: [0, 2.3, 0] }, 1);
    const r = seeded(41);
    for (let i = 0; i < 14; i++) {
      const [a, y] = [r() * 6.3, r() * 1.4 - 0.7];
      const out = Math.sqrt(1.6 - y * y) * 0.98;
      b.blob(0.11, i % 3 ? "#f2a22c" : "#c8402e", { p: [Math.sin(a) * out, 2.3 + y, Math.cos(a) * out] });
    }
  });
  const palm = merged((b) => {
    let x = 0;
    for (let i = 0; i < 6; i++) {
      x += i * 0.045;
      b.cylinder(0.13, 0.17, 1.15, i % 2 ? "#8b7355" : "#7c664b", { p: [x, 0.55 + i * 1.05, 0], r: [0, 0, -i * 0.042] }, 6);
    }
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      b.group({ p: [x, 6.4, 0], r: [0, a, 0] }, () => {
        b.cone(0.34, 1.7, i % 2 ? "#4f8a2f" : "#63a03a", { p: [0, 0.2, 0.75], r: [Math.PI / 2 - 0.25, 0, 0], s: [1, 1, 0.18] }, 4);
        b.cone(0.3, 1.5, i % 2 ? "#5b9434" : "#4a8030", { p: [0, -0.12, 2], r: [Math.PI / 2 + 0.4, 0, 0], s: [1, 1, 0.18] }, 4);
      });
    }
    for (const [cx, cz] of [[0.2, 0.1], [-0.15, 0.18], [0, -0.22]]) b.blob(0.19, "#7d8f2c", { p: [x + cx, 6.15, cz] });
  });
  const banana = merged((b) => {
    b.cylinder(0.08, 0.14, 1.4, "#8fa34a", { p: [0, 0.7, 0] }, 5);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.4;
      b.group({ p: [0, 1.35 + (i % 2) * 0.2, 0], r: [0, a, 0] }, () => b.cone(0.42, 1.6, i % 2 ? "#74a838" : "#5d9430", { p: [0, 0.32, 0.6], r: [1.0, 0, 0], s: [1, 1, 0.1] }, 4));
    }
  });
  const house = merged((b) => {
    b.box([1, 0.65, 1], "#ffffff", { p: [0, 0.325, 0] });
    b.roof(1.05, 1.05, 0.35, 0.5, "#c9b7a6", { p: [0, 0.65, 0] });
  });
  const bamboo = merged((b) => {
    bambooTops.forEach(([x, z, h], i) => {
      const lean: [number, number, number] = [z * 0.2, 0, -x * 0.2];
      b.cylinder(0.04, 0.075, h, i % 2 ? "#a5b552" : "#8c9c3c", { p: [x * 1.25, h / 2, z * 1.25], r: lean }, 4);
    });
  });
  const rice = merged((b) => {
    for (const [x, z] of [[0, 0], [0.5, 0.3], [-0.4, 0.4], [0.2, -0.5]]) b.cone(0.18, 0.55, "#96bd3c", { p: [x, 0.27, z] }, 3);
  });
  const grass = merged((b) => {
    for (const [x, z, h] of [[0, 0, 0.4], [0.18, 0.1, 0.28], [-0.14, 0.12, 0.32], [0.04, -0.17, 0.25]]) b.cone(0.07, h, "#7f9a3c", { p: [x, h / 2, z] }, 3);
  });
  const bush = canopy([[0, 0.34, 0, 0.42, 12], [0.3, 0.24, 0.12, 0.28, 6]], 0.46);
  const pole = merged((b) => {
    b.cylinder(0.09, 0.14, 7, "#8d8577", { p: [0, 3.5, 0] }, 6);
    b.box([1.3, 0.1, 0.1], "#6f685c", { p: [0, 6.7, 0] });
    b.box([0.07, 0.07, 0.7], "#6f685c", { p: [0, 5.6, 0.35] });
    b.box([0.22, 0.12, 0.3], "#fff0b8", { p: [0, 5.52, 0.72] });
  });
  const cable = merged((b) => b.box([0.025, 0.025, 1], "#2c2c2e"));
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const roofMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
  // Things that crowd a village roadside.
  const pot = merged((b) => {
    b.cylinder(0.17, 0.12, 0.28, "#a5563a", { p: [0, 0.14, 0] }, 7);
    b.blob(0.22, "#4f8a3a", { p: [0, 0.42, 0] });
    b.blob(0.09, "#d9465a", { p: [0.1, 0.55, 0.08] });
  });
  const drum = merged((b) => {
    b.cylinder(0.3, 0.3, 0.85, "#2f6a8f", { p: [0, 0.43, 0] }, 10);
    for (const y of [0.22, 0.66]) b.cylinder(0.315, 0.315, 0.05, "#1f4a66", { p: [0, y, 0] }, 10);
  });
  const signboard = merged((b) => {
    for (const x of [-0.5, 0.5]) b.box([0.07, 1.5, 0.07], "#6a6f73", { p: [x, 0.75, 0] });
    b.box([1.25, 0.55, 0.06], "#1d7a4d", { p: [0, 1.6, 0] });
    b.box([1.0, 0.08, 0.02], "#f3efe0", { p: [0, 1.68, 0.04] });
    b.box([0.7, 0.08, 0.02], "#f3efe0", { p: [-0.1, 1.5, 0.04] });
  });
  const cart = merged((b) => {
    b.box([1.3, 0.55, 0.7], "#2f7f86", { p: [0, 0.72, 0] });
    b.box([1.24, 0.5, 0.62], "#cfe3e6", { p: [0, 1.24, 0] });
    b.box([1.5, 0.08, 0.95], "#c8452f", { p: [0, 1.66, 0.04], r: [0.1, 0, 0] });
    for (const x of [-0.6, 0.6]) b.box([0.05, 0.7, 0.05], "#d8d2c2", { p: [x, 1.3, 0.34] });
    for (const x of [-0.55, 0.55]) b.cylinder(0.24, 0.24, 0.09, "#222222", { p: [x, 0.24, 0.3], r: [Math.PI / 2, 0, 0] }, 10);
  });
  // The masonry base old houses stand on, one unit each way, and the steps up to the door.
  const plinth = merged((b) => {
    b.box([1.02, 1, 1.02], "#9a9284", { p: [0, 0.5, 0] });
    b.box([1.05, 0.14, 1.05], "#b9b0a0", { p: [0, 0.96, 0] });
    for (const x of [-0.32, 0, 0.32]) b.box([0.12, 0.3, 1.04], "#4f4a44", { p: [x, 0.45, 0] });
  });
  const steps = merged((b) => {
    for (let i = 0; i < 4; i++) b.box([1.5, 0.17, 0.26], i % 2 ? "#b4ab9a" : "#a79e8e", { p: [0, 0.6 - i * 0.17, 0.14 + i * 0.25] });
  });
  const dish = merged((b) => {
    b.cylinder(0.03, 0.03, 0.6, "#8a8f94", { p: [0, 0.3, 0] }, 5);
    b.add(new THREE.SphereGeometry(0.55, 12, 5, 0, Math.PI * 2, 0, Math.PI * 0.32), "#c9ccce", { p: [0, 1.0, 0.1], r: [Math.PI * 0.72, 0, 0] });
    b.cylinder(0.012, 0.012, 0.5, "#6a6f73", { p: [0, 0.75, 0.3], r: [1.1, 0, 0] }, 4);
  });
  // A line of washing between two sticks.
  const laundry = merged((b) => {
    for (const x of [-1.2, 1.2]) b.box([0.06, 1.7, 0.06], "#8a6a45", { p: [x, 0.85, 0] });
    b.box([2.4, 0.02, 0.02], "#555555", { p: [0, 1.62, 0] });
    ["#c8402e", "#e8e2d0", "#2f6a8f", "#d9a520", "#7a4a8a"].forEach((hex, i) => b.box([0.34, 0.45 + (i % 2) * 0.2, 0.025], hex, { p: [-0.9 + i * 0.45, 1.38 - (i % 2) * 0.1, 0] }));
  });
  return { leaves, tufts, plinth, steps, dish, laundry, pot, drum, signboard, cart, wall, plank, roof, roofOld, gable, door, window, shutter, gutter, pipe, porch, terrace, stilt, fence, tree, fruit, palm, banana, house, bamboo, rice, grass, bush, pole, cable, material, roofMaterial };
}

type Line = readonly [width: number, points: readonly (readonly [number, number])[], color: string];

/** Strips laid along lines, following the ground (or flat at `level`). */
function ribbon(lines: readonly Line[], lift: number, level?: number) {
  const position: number[] = [];
  const color: number[] = [];
  for (const [width, points, hex] of lines) {
    const c = new THREE.Color();
    for (let i = 1; i < points.length; i++) {
      const [ax, az] = points[i - 1];
      const [bx, bz] = points[i];
      const length = Math.hypot(bx - ax, bz - az) || 1;
      const [ux, uz] = [(bx - ax) / length, (bz - az) / length];
      const [nx, nz] = [-uz * (width / 2), ux * (width / 2)];
      // Run a little past each end so the bends have no gaps.
      const extra = width * 0.3;
      const steps = level === undefined ? Math.ceil((length + extra * 2) / 3) : 1;
      for (let s = 0; s < steps; s++) {
        const corner = (k: number, side: number) => {
          const t = -extra + ((length + extra * 2) * (s + k)) / steps;
          const [x, z] = [ax + ux * t + nx * side, az + uz * t + nz * side];
          return [x, (level ?? groundY(x, z)) + lift + (i % 3) * 0.006, z];
        };
        const [a1, a2, b1, b2] = [corner(0, 1), corner(0, -1), corner(1, 1), corner(1, -1)];
        position.push(...a1, ...b1, ...a2, ...a2, ...b1, ...b2);
        c.set(hex);
        // Older and newer patches along the way.
        const [mx, mz] = [(a1[0] + b2[0]) / 2, (a1[2] + b2[2]) / 2];
        c.offsetHSL(0, 0, (Math.sin(mx * 0.37) * Math.cos(mz * 0.41) + Math.sin((mx - mz) * 1.3)) * 0.01);
        for (let v = 0; v < 6; v++) color.push(c.r, c.g, c.b);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(color, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** Fields and ponds as sheets that sit on the slope. */
function sheets(plots: readonly (Plot & { color: string })[], lift: number) {
  return ribbon(
    plots.map((p) => [p.d, [[p.x - p.w / 2 + p.d * 0.3, p.z], [p.x + p.w / 2 - p.d * 0.3, p.z]], p.color] as const),
    lift,
  );
}

const painted = (position: number[], color: number[]) => {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(color, 3));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
};

/** The land itself: the walking grid coloured by what it is, cut into bands so most can be skipped. */
function land() {
  const h = heights();
  const { step, minX, minZ, cols, rows } = GRID;
  const random = seeded(3);
  const c = new THREE.Color();
  const bands = 5;
  const parts = Array.from({ length: bands }, () => ({ position: [] as number[], color: [] as number[] }));
  const point = (i: number, j: number) => [minX + i * step, h[j * cols + i], minZ + j * step];
  const [lush, plain, dry] = ["#768f40", "#879f4b", "#a09b59"].map((hex) => new THREE.Color(hex));
  const triangle = (into: (typeof parts)[number], a: number[], b: number[], d: number[]) => {
    const [x, z] = [(a[0] + b[0] + d[0]) / 3, (a[2] + b[2] + d[2]) / 3];
    const { y, slope } = landAt(x, z);
    const grain = (random() - 0.5) * 0.018;
    into.position.push(...a, ...b, ...d);
    for (const [vx, , vz] of [a, b, d]) {
      // Lush and dry patches that fade into one another from corner to corner.
      const patch = Math.sin(vx * 0.071) * Math.cos(vz * 0.053) + Math.sin((vx + vz) * 0.023) + Math.sin(vx * 0.19 - vz * 0.16) * 0.35;
      // The banks of the bend are overgrown; only the gorge shows bare rock.
      if (slope > 0.55) c.set(slope > 1 && nearestOn(KELOK, x, z).d > 45 ? "#a8835e" : "#5f7a37");
      else if (y < -30) c.set("#5f7c3e");
      else c.copy(plain).lerp(patch < 0 ? dry : lush, Math.min(1, Math.abs(patch) * 0.8));
      c.offsetHSL(0, 0, grain);
      into.color.push(c.r, c.g, c.b);
    }
  };
  const band = (j: number) => parts[Math.min(bands - 1, Math.floor((j / (rows - 1)) * bands))];
  for (let j = 0; j < rows - 1; j++) {
    for (let i = 0; i < cols - 1; i++) {
      triangle(band(j), point(i, j), point(i, j + 1), point(i + 1, j));
      triangle(band(j), point(i + 1, j), point(i, j + 1), point(i + 1, j + 1));
    }
  }
  // Each edge of the grid carried straight outwards.
  const far = 700;
  const strip = (into: (typeof parts)[number], a: number[], b: number[], dx: number, dz: number) => {
    const [a2, b2] = [[a[0] + dx, a[1], a[2] + dz], [b[0] + dx, b[1], b[2] + dz]];
    triangle(into, a, b, a2);
    triangle(into, a2, b, b2);
  };
  for (let i = 0; i < cols - 1; i++) {
    strip(parts[0], point(i + 1, 0), point(i, 0), 0, -far);
    strip(parts[bands - 1], point(i, rows - 1), point(i + 1, rows - 1), 0, far);
  }
  for (let j = 0; j < rows - 1; j++) {
    strip(band(j), point(0, j), point(0, j + 1), -far, 0);
    strip(band(j), point(cols - 1, j + 1), point(cols - 1, j), far, 0);
  }
  for (const [i, j, sx, sz] of [[0, 0, -1, -1], [cols - 1, 0, 1, -1], [0, rows - 1, -1, 1], [cols - 1, rows - 1, 1, 1]]) {
    const a = point(i, j);
    const [b, d, e] = [[a[0] + sx * far, a[1], a[2]], [a[0], a[1], a[2] + sz * far], [a[0] + sx * far, a[1], a[2] + sz * far]];
    const flip = sx * sz > 0;
    triangle(band(j), a, flip ? d : b, flip ? b : d);
    triangle(band(j), b, flip ? d : e, flip ? e : d);
  }
  return parts.map((p) => painted(p.position, p.color));
}

/** A rectangle of ground following the slope, in small tiles of two close shades. */
function paving(cx: number, cz: number, w: number, d: number, turn: number, shades: [string, string], lift: number, tile = 2) {
  const position: number[] = [];
  const color: number[] = [];
  const [nx, nz] = [Math.max(1, Math.round(w / tile)), Math.max(1, Math.round(d / tile))];
  const at = (i: number, j: number) => {
    const [lx, lz] = [(i / nx - 0.5) * w, (j / nz - 0.5) * d];
    const [x, z] = [cx + lx * Math.cos(turn) + lz * Math.sin(turn), cz - lx * Math.sin(turn) + lz * Math.cos(turn)];
    return [x, groundY(x, z) + lift, z];
  };
  const c = new THREE.Color();
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < nz; j++) {
      c.set(shades[(i + j) % 2]);
      position.push(...at(i, j), ...at(i, j + 1), ...at(i + 1, j), ...at(i + 1, j), ...at(i, j + 1), ...at(i + 1, j + 1));
      for (let v = 0; v < 6; v++) color.push(c.r, c.g, c.b);
    }
  }
  return painted(position, color);
}

/** Everything that lies or stands fixed on the land, as one piece. */
function fixtures() {
  // A darker shoulder under every road, then the surface, then the middle worn paler.
  // Long ago every way was trodden earth, with grass creeping in from the sides.
  const old = !FEATURES.modern;
  const shoulders = ribbon(ROADS.map(([w, p]) => [w + (old ? 0.6 : 0.9), p, old ? "#7d7248" : "#9b9484"] as const), 0.07);
  const roads = ribbon(ROADS.map(([w, p]) => [w * (old ? 0.82 : 1), p, old ? "#9c7a52" : w > 3 ? "#767069" : "#b39a72"] as const), 0.12);
  const worn = ribbon(ROADS.map(([w, p]) => [w * (old ? 0.36 : 0.45), p, old ? "#b39268" : w > 3 ? "#847d75" : "#c1a87e"] as const), 0.14);
  const river = ribbon(RIVER.map((p) => [18, p, "#ffffff"] as const), 0.7, GORGE_FLOOR);
  const r = seeded(5);
  const fields = sheets(
    SAWAH.map((p) => ({ ...p, color: r() < 0.35 ? "#8fb0a0" : r() < 0.6 ? "#a8c24f" : "#d0bc4e" })),
    0.07,
  );
  const dikes = ribbon(
    SAWAH.map(({ x, z, w, d }) => [0.7, [[x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x + w / 2, z + d / 2], [x - w / 2, z + d / 2], [x - w / 2, z - d / 2]], "#8a6a45"] as const),
    0.16,
  );
  const ponds = sheets(PONDS.map((p) => ({ ...p, color: "#ffffff" })), 0.12);
  const banks = sheets(PONDS.map((p) => ({ ...p, w: p.w + 1.6, d: p.d + 1.6, color: "#8a7a5a" })), 0.05);
  const [mx, mz, mw, md, mt] = MOSQUE;
  const yards = [
    paving(PLAZA.x, PLAZA.z, PLAZA.w, PLAZA.d, 0, old ? ["#a58a62", "#9d825c"] : ["#aaa59a", "#a29d93"], 0.1, 1.2),
    paving(mx, mz, mw + 6, md + 6, mt, old ? ["#8f8a7c", "#837e70"] : ["#d3c8ae", "#ccc0a6"], 0.09, old ? 0.9 : 2),
    paving(FIELD.x, FIELD.z, FIELD.w + 2, FIELD.d + 2, 0, ["#7fae4a", "#7aa846"], 0.08, 4),
    // Worn earth where the bridge lands.
    ...BRIDGE.map(([x, z]) => paving(x, z, 7, 7, 0, ["#a8916c", "#9d8763"], 0.09)),
  ];
  // The red and yellow walls of the bend.
  const walls = merged((b) => {
    // Yellow parapets with red chevrons painted along them.
    KELOK_WALLS.forEach(([x, z, w, d, turn]) => {
      const along = Math.max(w, d);
      b.group({ p: [x, groundY(x, z) + 0.35, z], r: [0, turn + (d > w ? Math.PI / 2 : 0), 0] }, () => {
        const thick = Math.min(w, d);
        if (old) {
          // Dry-stone walling under moss.
          for (let i = 0; i < 3; i++) b.blob(0.3, i % 2 ? "#7a756a" : "#8a857a", { p: [-along / 2 + (i + 0.5) * (along / 3), -0.05, 0], s: [1.1, 0.85, thick * 1.6] });
          for (let i = 0; i < 2; i++) b.blob(0.26, "#706b60", { p: [-along / 4 + i * (along / 2), 0.3, 0], s: [1.2, 0.75, thick * 1.5] });
          b.box([along, 0.07, thick * 0.8], "#5f7a37", { p: [0, 0.48, 0] });
          return;
        }
        b.box([along + 0.05, 0.85, thick], "#d9ac3c");
        b.box([along + 0.05, 0.08, thick + 0.06], "#d8d2c0", { p: [0, 0.46, 0] });
        for (const face of [-1, 1]) {
          for (const half of [-1, 1]) b.box([0.62, 0.22, 0.02], "#a83a30", { p: [0, half * 0.19, face * (thick / 2 + 0.012)], r: [0, 0, -half * 0.75] });
        }
      });
    });
  });
  const clearOfRoads = ([x, z]: [number, number]) => onRoadBy([x, z, 0.2, 0.2, 0], 0.2) <= 0;
  // Round the mosque and the office the street is laid with paving blocks, without any painted line.
  const paved = ([x, z]: [number, number]) => Math.hypot(x, z + 30) < 85;
  const blocks: Line[] = [];
  for (const [width, points] of old ? [] : ROADS) {
    for (let i = 1; i < points.length; i++) {
      const [[ax, az], [bx, bz]] = [points[i - 1], points[i]];
      const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 2);
      const at = (t: number): [number, number] => [ax + ((bx - ax) * t) / n, az + ((bz - az) * t) / n];
      for (let k = 0; k < n; k++) if (paved(at(k + 0.5))) blocks.push([width, [at(k), at(k + 1)], k % 2 ? "#97928a" : "#8f8a83"]);
    }
  }
  const pavedRoads = ribbon(blocks, 0.15);
  // None of the streets in the photographs has a painted line; only the ditch beside the asphalt.
  const ditch: Line[] = [];
  for (const [width, points] of old ? [] : ROADS) {
    if (width <= 3) continue;
    for (let i = 1; i < points.length; i++) {
      const [[ax, az], [bx, bz]] = [points[i - 1], points[i]];
      const length = Math.hypot(bx - ax, bz - az);
      if (!length) continue;
      const [ux, uz] = [(bx - ax) / length, (bz - az) / length];
      const at = (t: number, off: number): [number, number] => [ax + ux * t - uz * off, az + uz * t + ux * off];
      if (length < 4) continue;
      for (const side of [-1, 1]) {
        // In short lengths, left out wherever another road crosses.
        for (let t = 0.6; t + 2 < length; t += 2) {
          if (!paved(at(t + 1, 0)) && clearOfRoads(at(t + 1, side * (width / 2 + 0.55)))) {
            ditch.push([0.32, [at(t, side * (width / 2 + 0.55)), at(t + 2, side * (width / 2 + 0.55))], "#4f4a3c"]);
          }
        }
      }
    }
  }
  const ditches = ribbon(ditch, 0.11);
  // Raised earth bunds with grass on them round every rice plot.
  const bunds = merged((b) => {
    for (const { x, z, w, d } of old ? SAWAH : []) {
      for (const [ex, ez, long, turn] of [[x, z - d / 2, w, 0], [x, z + d / 2, w, 0], [x - w / 2, z, d, Math.PI / 2], [x + w / 2, z, d, Math.PI / 2]] as const) {
        const n = Math.ceil(long / 4);
        for (let i = 0; i < n; i++) {
          const at = -long / 2 + (i + 0.5) * (long / n);
          const [px, pz] = [ex + (turn ? 0 : at), ez + (turn ? at : 0)];
          const y = groundY(px, pz);
          b.box([long / n + 0.1, 0.26, 0.55], "#7b5c3a", { p: [px, y + 0.13, pz], r: [0, turn, 0] });
          b.box([long / n + 0.1, 0.09, 0.4], "#64893a", { p: [px, y + 0.29, pz], r: [0, turn, 0] });
        }
      }
    }
  });
  const parts = [shoulders, roads, worn, pavedRoads, ditches, fields, dikes, banks, ...yards, walls, ...(old ? [bunds] : [])];
  const all = mergeGeometries(parts, false);
  parts.forEach((part) => part.dispose());
  const water = mergeGeometries([river, ponds], false);
  river.dispose();
  ponds.dispose();
  return { all, water };
}

/** Evening sky, the sun low in the west, the two volcanoes and the far hills. Drawn around the camera. */
function horizon() {
  const sky = new THREE.SphereGeometry(1050, 24, 16).toNonIndexed();
  sky.deleteAttribute("uv");
  const at = sky.attributes.position;
  const color = new Float32Array(at.count * 3);
  const stops = [
    [-1, new THREE.Color("#c9b394")],
    [0.02, new THREE.Color("#ffd3a0")],
    [0.14, new THREE.Color("#f6c9ae")],
    [0.34, new THREE.Color("#b9c6e0")],
    [1, new THREE.Color("#6f93cc")],
  ] as const;
  const c = new THREE.Color();
  for (let i = 0; i < at.count; i++) {
    const up = at.getY(i) / 1050;
    const k = Math.max(1, stops.findIndex(([h]) => h >= up));
    c.lerpColors(stops[k - 1][1], stops[k][1], Math.min(1, Math.max(0, (up - stops[k - 1][0]) / (stops[k][0] - stops[k - 1][0]))));
    color.set([c.r, c.g, c.b], i * 3);
  }
  sky.setAttribute("color", new THREE.BufferAttribute(color, 3));
  sky.computeVertexNormals();
  const rest = merged((b) => {
    const peak = (dx: number, dz: number, radius: number, height: number, tone: string) => b.cone(radius, height, tone, { p: [dx, height / 2 - 40, dz] }, 16);
    // Singgalang to the south-south-west, Marapi (smoking) to the east-south-east.
    peak(-260, 640, 340, 230, "#8a86a8");
    peak(650, 270, 310, 200, "#98929f");
    for (const [y, x, size] of [[178, 0, 26], [205, 18, 34], [236, 44, 40]]) b.blob(size, "#f4dccb", { p: [650 + x, y, 270], s: [1.2, 0.7, 1] });
    const r = seeded(11);
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      peak(Math.sin(a) * 720, Math.cos(a) * 720, 120 + r() * 80, 55 + r() * 45, r() < 0.5 ? "#8c9a86" : "#a09f8e");
    }
    for (let i = 0; i < 14; i++) {
      const [a, up] = [r() * 6.3, 190 + r() * 170];
      for (let j = 0; j < 4; j++) b.blob(22 + r() * 20, "#ffe6d2", { p: [Math.sin(a) * 820 + j * 34, up + r() * 10, Math.cos(a) * 820 + j * 12], s: [1.6, 0.42, 1.1] });
    }
    b.add(new THREE.CircleGeometry(48, 20), "#fff0bc", { p: [-930, 260, 190], r: [0, Math.PI / 2 - 0.2, 0] });
  });
  const all = mergeGeometries([sky, rest], false);
  sky.dispose();
  rest.dispose();
  return all;
}

export function scenery() {
  const { all, water } = fixtures();
  return { land: land(), fixtures: all, water, horizon: horizon() };
}

export function dogGeometry() {
  return merged((b) => {
    const fur = "#8a6238";
    b.box([0.42, 0.4, 0.9], fur, { p: [0, 0.55, 0] });
    b.box([0.36, 0.36, 0.36], fur, { p: [0, 0.86, 0.55] });
    b.box([0.18, 0.16, 0.22], "#5f4126", { p: [0, 0.8, 0.82] });
    for (const s of [-1, 1]) {
      b.cone(0.09, 0.22, "#5f4126", { p: [s * 0.13, 1.13, 0.5] }, 4);
      b.box([0.06, 0.06, 0.02], "#1d1310", { p: [s * 0.09, 0.93, 0.74] });
      for (const z of [-0.3, 0.3]) b.box([0.12, 0.38, 0.12], fur, { p: [s * 0.15, 0.19, z] });
    }
    b.cylinder(0.04, 0.06, 0.45, fur, { p: [0, 0.85, -0.55], r: [-0.8, 0, 0] }, 5);
  });
}
