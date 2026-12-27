/**
 * Guguak Tinggi around the year 1100, imagined: plain timber houses on posts under palm thatch, bamboo fences,
 * an open meeting hall where the mosque is today. No record of how it looked survives; nothing here is carved or
 * horned, so it reads as a lived-in village rather than a museum.
 */
import * as THREE from "three";
import { LANDMARKS } from "@/config/guguak";
import { Builder, seeded } from "@/game/environment/builder";
import { facing, FIELD, LAPAU, MINARET, MOSQUE, onRect, roadAt, SCHOOL, SPOTS } from "@/shared/kampung/places";
import { groundY } from "@/shared/kampung/terrain";
import { bridge, type Sign } from "./landmarks";

const WOOD = "#6b4a2e";
const BOARD = "#8b6a45";
const DARK = "#3f2c1c";
const BAMBOO = "#a89452";
const STONE = "#807a6e";
const IJUK = "#4a3c30";
const RUMBIA = "#8d7448";

type Rect = readonly [number, number, number, number, number];
type Vec3 = [number, number, number];

/** A thatched roof one unit each way, in ragged courses. `ridge` 1 is a gable, less is hipped. */
function thatch(b: Builder, ridge: number, tones: [string, string, string]) {
  const random = seeded(83);
  const corners: Vec3[] = [[-0.5, 0, 0.5], [0.5, 0, 0.5], [0.5, 0, -0.5], [-0.5, 0, -0.5]];
  const left: Vec3 = [-ridge / 2, 1, 0];
  const right: Vec3 = [ridge / 2, 1, 0];
  const mix = (p: Vec3, q: Vec3, t: number): Vec3 => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
  const faces: [Vec3, Vec3, Vec3, Vec3, number][] = [
    [corners[0], corners[1], left, right, 12],
    [corners[2], corners[3], right, left, 12],
    [corners[1], corners[2], right, right, 6],
    [corners[3], corners[0], left, left, 6],
  ];
  const strips: number[][][] = [[], [], []];
  for (const [a, c, top0, top1, n] of faces) {
    for (let j = 0; j < 4; j++) {
      for (let i = 0; i < n; i++) {
        const point = (u: number, up: number, lift: number): Vec3 => {
          const p = mix(mix(a, c, u), mix(top0, top1, u), up);
          return [p[0], p[1] + lift, p[2]];
        };
        const [u0, u1] = [i / n, (i + 1) / n];
        const [low, high] = [j / 4, (j + 1) / 4];
        // Each bundle hangs a little unevenly over the course below.
        const hang = Math.max(0, low - random() * 0.06);
        const quad = [point(u0, hang, 0.05), point(u1, hang, 0.05), point(u1, high, 0), point(u0, high, 0)];
        strips[Math.floor(random() * 3)].push([...quad[0], ...quad[1], ...quad[2]], [...quad[0], ...quad[2], ...quad[3]]);
      }
    }
  }
  strips.forEach((triangles, i) => triangles.length && b.mesh(triangles, tones[i]));
  // The ridge pole.
  if (ridge > 0) b.box([ridge + 0.04, 0.05, 0.05], "#6a5a48", { p: [0, 1.01, 0] });
}

const made = (draw: (b: Builder) => void) => {
  const b = new Builder();
  draw(b);
  return b.build();
};

/** Unit shapes that replace today's; tinted per house. */
export function ancientPieces() {
  const tones: [string, string, string] = ["#ffffff", "#dcdcdc", "#c2c2c2"];
  const roof = made((b) => thatch(b, 0.5, tones));
  const roofOld = made((b) => thatch(b, 0.3, tones));
  const gable = made((b) => thatch(b, 1, tones));
  const door = made((b) => {
    b.box([1.04, 1.95, 0.05], DARK, { p: [0, 0.98, 0.01] });
    for (let i = 0; i < 5; i++) b.box([0.17, 1.82, 0.04], i % 2 ? BOARD : WOOD, { p: [-0.36 + i * 0.18, 0.93, 0.045] });
    for (const y of [0.45, 1.45]) b.box([0.95, 0.08, 0.03], DARK, { p: [0, y, 0.075] });
  });
  const fence = made((b) => {
    for (const x of [-0.48, 0, 0.48]) b.box([0.035, 1.1, 1], DARK, { p: [x, 0.55, 0] });
    for (const y of [0.42, 0.8]) b.box([1, 0.06, 0.45], BAMBOO, { p: [0, y, 0] });
    for (let i = 0; i < 12; i++) b.box([0.028, 0.88 + (i % 3) * 0.07, 0.35], BAMBOO, { p: [-0.45 + i * 0.082, 0.46, 0.2], r: [0, 0, i % 2 ? 0.05 : -0.04] });
  });
  return { roof, roofOld, gable, door, fence };
}

/** A thatched roof over a footprint, along whichever way it runs long. */
function roofed(b: Builder, w: number, d: number, y: number, rise: number, color: string, ridge = 0.55, over = 1.1) {
  const long = w >= d;
  b.group({ p: [0, y, 0], r: [0, long ? 0 : Math.PI / 2, 0], s: [(long ? w : d) + over, rise, (long ? d : w) + over] }, () =>
    thatch(b, ridge, [color, color === IJUK ? "#3d3128" : "#7c6540", color === IJUK ? "#554637" : "#9c8254"]),
  );
}

function posts(b: Builder, w: number, d: number, top: number) {
  const [nx, nz] = [Math.max(1, Math.round(w / 2.4)), Math.max(1, Math.round(d / 2.6))];
  for (let i = 0; i <= nx; i++) {
    for (let j = 0; j <= nz; j++) {
      // Only round the edge, so the floor stays open.
      if (i > 0 && i < nx && j > 0 && j < nz) continue;
      const [x, z] = [(i / nx - 0.5) * (w - 0.3), (j / nz - 0.5) * (d - 0.3)];
      b.cylinder(0.11, 0.13, top + 0.6, WOOD, { p: [x, top / 2 - 0.3, z] }, 7);
    }
  }
}

/** An open floor under thatch: a place to sit, meet or trade. */
function pavilion(b: Builder, w: number, d: number, floor: number, high: number, rise: number, color = RUMBIA) {
  posts(b, w, d, floor + high);
  b.box([w, 0.16, d], BOARD, { p: [0, floor, 0] });
  roofed(b, w, d, floor + high, rise, color);
}

/** A closed timber house on posts. */
function hut(b: Builder, w: number, d: number, high: number, rise: number, color = RUMBIA) {
  posts(b, w, d, 1);
  b.box([w, high, d], BOARD, { p: [0, 1 + high / 2, 0] });
  for (let x = -w / 2 + 0.3; x < w / 2; x += 0.6) for (const s of [-1, 1]) b.box([0.05, high, 0.04], DARK, { p: [x, 1 + high / 2, (s * d) / 2] });
  b.box([0.95, 1.8, 0.05], DARK, { p: [0, 1.9, d / 2 + 0.03] });
  for (let i = 0; i < 4; i++) b.box([1.1, 0.07, 0.28], WOOD, { p: [0, 0.82 - i * 0.24, d / 2 + 0.2 + i * 0.25] });
  roofed(b, w, d, 1 + high, rise, color, 0.8);
}

export function ancientLandmarks() {
  const signs: Sign[] = [];
  const groups = new Map<string, Builder>();
  const group = (name: string) => groups.get(name) ?? groups.set(name, new Builder()).get(name)!;
  const place = (name: string, rect: Rect, draw: (b: Builder, w: number, d: number) => void) => {
    const [x, z, w, d, turn] = rect;
    const b = group(name);
    b.group({ p: [x, groundY(x, z), z], r: [0, turn, 0] }, () => draw(b, w, d));
  };
  const sign = (key: string, rect: Rect, text: string, lz: number, y: number, width: number) => {
    const [x, z] = onRect([...rect], 0, lz);
    signs.push({ key, text, position: [x, groundY(rect[0], rect[1]) + y, z], turn: rect[4], width, color: "#e9d3a0", background: "#3f2c1c" });
  };

  // Where the mosque stands today: the meeting hall, on a stone footing.
  place("masjid", MOSQUE, (b, w, d) => {
    b.box([w + 1.2, 1, d + 1.2], STONE, { p: [0, -0.15, 0] });
    pavilion(b, w, d, 0.6, 3.6, 4.2, IJUK);
  });
  sign("masjid", MOSQUE, "BALAI NAGARI", MOSQUE[3] / 2 + 0.3, 3.7, 3.8);
  // Where the minaret is: a bamboo lookout.
  place("masjid", MINARET, (b) => {
    for (const x of [-1, 1]) for (const z of [-1, 1]) b.cylinder(0.09, 0.14, 6.6, BAMBOO, { p: [x, 3.2, z], r: [-z * 0.05, 0, x * 0.05] }, 7);
    b.box([2.4, 0.12, 2.4], BOARD, { p: [0, 4.6, 0] });
    for (const s of [-1, 1]) b.box([2.4, 0.07, 0.07], BAMBOO, { p: [0, 5.4, s * 1.15] });
    roofed(b, 2.4, 2.4, 6.3, 1.4, RUMBIA, 0.1, 0.8);
  });

  place("pusat", facing(SPOTS.walinagari), (b, w, d) => hut(b, w, d, 2.8, 3.2, IJUK));
  SCHOOL.forEach((r, i) => place("sekolah", facing(r), (b, w, d) => hut(b, w, d, 2.2, 2.4, i % 2 ? IJUK : RUMBIA)));

  // Where the football field is: the silat ground, ringed with stones.
  const ring = group("sekolah");
  const radius = Math.min(FIELD.w, FIELD.d) * 0.34;
  for (let i = 0; i < 56; i++) {
    const a = (i / 56) * Math.PI * 2;
    const [x, z] = [FIELD.x + Math.cos(a) * radius, FIELD.z + Math.sin(a) * radius];
    ring.blob(0.28 + (i % 3) * 0.07, i % 2 ? STONE : "#6f6a60", { p: [x, groundY(x, z) + 0.1, z], s: [1.2, 0.65, 1] });
  }

  place("utara", facing(SPOTS.tabek), (b, w, d) => pavilion(b, w, d, 0.6, 3.4, 4, IJUK));
  place("utara", facing(SPOTS.mushala), (b, w, d) => hut(b, w, d, 2.2, 2.4));
  place("utara", facing(SPOTS.posyandu), (b, w, d) => hut(b, w, d, 2, 1.8));
  place("timur", facing(SPOTS.surau), (b, w, d) => pavilion(b, w, d, 0.8, 2.8, 3, IJUK));

  place("timur", LAPAU, (b, w, d) => {
    pavilion(b, w, d, 0.05, 2.8, 1.6);
    b.box([w, 2.2, 0.14], BOARD, { p: [0, 1.1, -d / 2] });
    b.box([w - 1.4, 0.9, 0.7], BOARD, { p: [0, 0.45, d / 2 - 0.5] });
    // Clay jars, and the bench everyone sits on.
    for (let i = 0; i < 4; i++) b.cylinder(0.14, 0.2, 0.36, "#8d4a2e", { p: [-1.4 + i * 0.9, 1.08, d / 2 - 0.5] }, 9);
    b.box([w * 0.7, 0.12, 0.45], WOOD, { p: [0, 0.55, d / 2 + 1.1] });
    for (const s of [-1, 1]) b.box([0.14, 0.55, 0.4], WOOD, { p: [s * w * 0.3, 0.27, d / 2 + 1.1] });
  });
  sign("lapau", LAPAU, "LAPAU", LAPAU[3] / 2 + 0.6, 2.6, 2.4);

  place("barat", facing(LANDMARKS.toko), (b, w, d) => {
    pavilion(b, w, d, 0.05, 2.8, 1.8);
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * Math.min(1, w / 6);
      b.cylinder(0.34, 0.24, 0.26, BAMBOO, { p: [x, 0.28, d / 2 - 0.6] }, 10);
      b.blob(0.22, ["#a8432e", "#d0a02c", "#5f8a37", "#cdb98a", "#b9762e"][i], { p: [x, 0.45, d / 2 - 0.6], s: [1.1, 0.6, 1.1] });
    }
  });

  // A plain timber gate on the eastern way.
  const gate = roadAt(340, 72);
  const along = roadAt(gate.x - 3, gate.z);
  const turn = Math.atan2(along.x - gate.x, along.z - gate.z);
  place("timur", [gate.x, gate.z, (gate.half + 1) * 2, 0.8, turn], (b, w) => {
    for (const s of [-1, 1]) b.cylinder(0.22, 0.3, 4.4, WOOD, { p: [(s * w) / 2, 2.2, 0] }, 8);
    b.box([w + 0.8, 0.32, 0.32], DARK, { p: [0, 4.2, 0] });
    roofed(b, w, 0.5, 4.4, 0.8, IJUK, 0.9, 0.9);
  });

  bridge(group("jembatan"), { rail: BOARD, deck: [BOARD, "#76522e"], beam: WOOD, rope: "#6e5a36", post: DARK });

  const meshes: { key: string; geometry: THREE.BufferGeometry }[] = [...groups].map(([key, b]) => ({ key, geometry: b.build() }));
  return { meshes, signs };
}
