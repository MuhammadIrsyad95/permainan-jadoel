/**
 * The buildings with their own shape, all built in code from what the street
 * photographs show. One merged piece per neighbourhood, so each is one draw call
 * and drops out when it is behind the camera.
 */
import * as THREE from "three";
import { BRIDGE, LANDMARKS } from "@/config/guguak";
import { FITTED } from "@/shared/kampung/houses";
import { facingCompass, OBSERVED } from "@/shared/kampung/observed";
import { Builder } from "@/game/environment/builder";
import { facing, FIELD, LAPAU, MINARET, MOSQUE, onRect, roadAt, SCHOOL, SPOTS } from "@/shared/kampung/places";
import { diamondRail, observed } from "./observed";
import { BRIDGE_HALF, deckY, groundY, type Point } from "@/shared/kampung/terrain";

export interface Sign {
  key: string;
  text: string;
  position: [number, number, number];
  turn: number;
  width: number;
  color: string;
  background: string;
}

type Vec3 = [number, number, number];

const STONE = "#f2e2bd";
const BAND = "#c4a374";
const WHITE = "#f4efe3";
const GLASS = "#2f6f55";
const SILVER = "#d3dade";
const GOLD = "#d9a62e";
const WOOD = "#6d4124";

/** An onion dome with its finial, standing on `y`. */
function dome(b: Builder, p: Vec3, radius: number, color: string, around = 16) {
  const profile = [
    [0.86, 0],
    [1.02, 0.22],
    [1.04, 0.45],
    [0.94, 0.72],
    [0.7, 0.98],
    [0.4, 1.18],
    [0.14, 1.34],
    [0.001, 1.5],
  ].map(([x, y]) => new THREE.Vector2(x * radius, y * radius));
  b.add(new THREE.LatheGeometry(profile, around), color, { p });
  const top = p[1] + radius * 1.5;
  b.cylinder(radius * 0.025, radius * 0.04, radius * 0.45, GOLD, { p: [p[0], top + radius * 0.18, p[2]] }, 5);
  b.blob(radius * 0.09, GOLD, { p: [p[0], top + radius * 0.2, p[2]] });
  b.add(new THREE.TorusGeometry(radius * 0.11, radius * 0.028, 4, 8, Math.PI * 1.5), GOLD, { p: [p[0], top + radius * 0.5, p[2]], r: [0, 0, -Math.PI * 0.25] });
}

/** A window with a rounded head, facing +z at the origin of the current group. */
function arched(b: Builder, x: number, y: number, z: number, w: number, h: number, frame = WHITE, glass = GLASS) {
  b.box([w + 0.24, h, 0.1], frame, { p: [x, y + h / 2, z] });
  b.add(new THREE.CircleGeometry(w / 2 + 0.12, 10, 0, Math.PI), frame, { p: [x, y + h, z + 0.05] });
  b.box([w, h - 0.1, 0.1], glass, { p: [x, y + h / 2, z + 0.03] });
  b.add(new THREE.CircleGeometry(w / 2, 10, 0, Math.PI), glass, { p: [x, y + h, z + 0.09] });
  b.box([0.07, h + w * 0.35, 0.04], frame, { p: [x, y + (h + w * 0.35) / 2, z + 0.1] });
  b.box([w, 0.07, 0.04], frame, { p: [x, y + h * 0.55, z + 0.1] });
}

/** Draws on one wall: inside, +z points out of it and x runs along it. */
function face(b: Builder, side: 0 | 1 | 2 | 3, halfW: number, halfD: number, draw: (length: number) => void) {
  const turn = (side * Math.PI) / 2;
  const out = side % 2 ? halfW : halfD;
  b.group({ p: [Math.sin(turn) * out, 0, Math.cos(turn) * out], r: [0, turn, 0] }, () => draw((side % 2 ? halfD : halfW) * 2));
}

/** A low wall with little posts round a roof or a terrace. */
function parapet(b: Builder, y: number, halfW: number, halfD: number, color = STONE) {
  for (const side of [0, 1, 2, 3] as const) {
    face(b, side, halfW, halfD, (length) => {
      b.box([length, 0.16, 0.22], BAND, { p: [0, y + 0.7, -0.11] });
      for (let x = -length / 2 + 0.2; x < length / 2; x += 0.55) b.box([0.16, 0.66, 0.14], color, { p: [x, y + 0.33, -0.11] });
    });
  }
}

// As seen from the street: a tan front, cream sides, orange-tiled stairs.
const TAN = "#c4ad86";
const CREAM = "#ece7d8";
const TRIM = "#9a7f5c";
const PANE = "#3a5a52";

/** A window with a pointed head and a lattice, facing +z. */
function pointed(b: Builder, x: number, y: number, w: number, h: number, frame = WHITE, glass = PANE) {
  b.box([w + 0.2, h, 0.1], frame, { p: [x, y + h / 2, 0.02] });
  for (const [size, color, z] of [[w + 0.2, frame, 0.02], [w, glass, 0.06]] as const) {
    b.add(new THREE.ConeGeometry(size / 2, w * 0.62 + (size - w), 2), color, { p: [x, y + h + (w * 0.62 + (size - w)) / 2, z], s: [1, 1, 0.08] });
  }
  b.box([w, h - 0.1, 0.1], glass, { p: [x, y + h / 2, 0.05] });
  b.box([0.06, h + w * 0.4, 0.04], frame, { p: [x, y + (h + w * 0.4) / 2, 0.12] });
  for (const s of [-1, 1]) b.box([0.04, h * 0.9, 0.03], frame, { p: [x, y + h / 2, 0.11], r: [0, 0, s * Math.atan2(w, h)] });
}

/** A silver dome with raised ribs. */
function ribbed(b: Builder, p: Vec3, radius: number, ribs: number) {
  dome(b, p, radius, "#dfe3e4", 24);
  for (let i = 0; i < ribs; i++) {
    b.add(new THREE.TorusGeometry(radius * 0.95, radius * 0.018, 3, 10, Math.PI / 2), "#b8c0c4", { p: [p[0], p[1] + radius * 0.34, p[2]], r: [0, (i / ribs) * Math.PI * 2, 0], s: [1.09, 1.18, 1] });
  }
}

/** Masjid Jami' Rambuti: two storeys, a pair of front stairs, a silver dome and corner turrets. */
function rambuti(b: Builder) {
  const [, , w, d] = MOSQUE;
  // The hall sits back, leaving the front strip for the terrace and stairs.
  const front = 4.2;
  const hw = w / 2;
  const hd = (d - front) / 2;
  const back = -front / 2;

  b.box([w + 1.4, 0.5, d + 1.4], "#a8977a", { p: [0, 0.15, 0] });
  b.group({ p: [0, 0.4, back] }, () => {
    b.box([w, 9, hd * 2], CREAM, { p: [0, 4.5, 0] });
    // The face towards the yard is tan.
    b.box([w + 0.04, 9, 0.2], TAN, { p: [0, 4.5, hd - 0.08] });
    for (const y of [4.2, 9]) b.box([w + 0.7, 0.4, hd * 2 + 0.7], WHITE, { p: [0, y, 0] });
    b.box([w + 0.3, 0.7, hd * 2 + 0.3], TRIM, { p: [0, 0.35, 0] });
    for (const side of [0, 1, 2, 3] as const) {
      face(b, side, hw, hd, (length) => {
        const n = Math.max(1, Math.floor((length - 1) / 4.4));
        const bay = length / n;
        for (let i = 0; i <= n; i++) b.box([0.5, 9, 0.3], side === 0 ? TAN : CREAM, { p: [(i - n / 2) * bay, 4.5, 0.04] });
        for (let i = 0; i < n; i++) {
          const x = (i - (n - 1) / 2) * bay;
          if (side === 0 && Math.abs(x) < 3.4) continue;
          // Downstairs a diamond lattice; upstairs three pointed windows to a bay.
          b.box([bay - 1.3, 2.1, 0.08], "#7d6e5a", { p: [x, 2.1, 0.01] });
          for (let k = -1.5; k <= 1.5; k++) b.box([0.55, 0.55, 0.05], WHITE, { p: [x + k * ((bay - 1.3) / 4), 2.1, 0.07], r: [0, 0, Math.PI / 4] });
          b.box([bay - 1.2, 0.14, 0.12], WHITE, { p: [x, 3.22, 0.06] });
          for (const k of [-1, 0, 1]) pointed(b, x + k * ((bay - 1) / 3.2), 5.3, Math.min(0.9, (bay - 1.4) / 3.2), k ? 1.8 : 2.2);
        }
      });
    }
    parapet(b, 9.2, hw - 0.3, hd - 0.3, CREAM);

    // Flat roof, drum, the great dome and four small turrets.
    b.box([w - 1.2, 0.3, hd * 2 - 1.2], "#9c9384", { p: [0, 9.3, 0] });
    const radius = Math.min(hw, hd) * 0.5;
    b.cylinder(radius * 0.98, radius * 1.05, 2, CREAM, { p: [0, 10.4, 0] }, 16);
    for (let i = 0; i < 16; i++) {
      const at = ((i + 0.5) / 16) * Math.PI * 2;
      b.group({ p: [Math.sin(at) * radius * 1.02, 9.9, Math.cos(at) * radius * 1.02], r: [0, at, 0] }, () => pointed(b, 0, 0, 0.45, 0.6));
    }
    b.cylinder(radius * 1.1, radius * 1.1, 0.3, WHITE, { p: [0, 11.5, 0] }, 24);
    ribbed(b, [0, 11.6, 0], radius, 16);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const [x, z] = [sx * (hw - 1.3), sz * (hd - 1.3)];
        b.cylinder(0.75, 0.82, 2.4, CREAM, { p: [x, 10.4, z] }, 8);
        for (let i = 0; i < 8; i += 2) {
          const at = (i / 8) * Math.PI * 2;
          b.group({ p: [x + Math.sin(at) * 0.78, 9.7, z + Math.cos(at) * 0.78], r: [0, at, 0] }, () => pointed(b, 0, 0, 0.3, 0.8));
        }
        b.cylinder(0.98, 0.98, 0.22, WHITE, { p: [x, 11.7, z] }, 8);
        ribbed(b, [x, 11.8, z], 0.75, 8);
      }
    }
  });

  // The front: terrace upstairs, the portal under a raised name board, a stair from each side.
  const wall = d / 2 - front;
  const floor = 4.6;
  b.box([6.4, 0.35, front - 0.4], CREAM, { p: [0, floor - 0.17, wall + (front - 0.4) / 2] });
  for (const x of [-3, 3]) b.box([0.45, floor, 0.45], CREAM, { p: [x, floor / 2, d / 2 - 0.55] });
  b.group({ p: [0, 0.4, wall + 0.02] }, () => {
    for (const x of [-4.8, -1.7, 1.7, 4.8]) pointed(b, x, 0.7, 1, 1.5);
  });
  const run = hw - 3.4;
  const steps = 18;
  for (const s of [-1, 1]) {
    for (let i = 0; i < steps; i++) {
      const top = ((i + 1) / steps) * floor;
      const x = s * (3.2 + run * (1 - (i + 0.5) / steps));
      b.box([run / steps + 0.02, top, 2.1], CREAM, { p: [x, top / 2, d / 2 - 1.5] });
      b.box([run / steps + 0.03, 0.07, 2.16], i % 2 ? "#d8964e" : "#e2ad66", { p: [x, top + 0.02, d / 2 - 1.5] });
      for (const z of [d / 2 - 0.5, d / 2 - 2.5]) b.cylinder(0.07, 0.1, 0.8, CREAM, { p: [x, top + 0.42, z] }, 6);
    }
    const slope = Math.atan2(floor, run);
    for (const z of [d / 2 - 0.5, d / 2 - 2.5]) b.box([Math.hypot(run, floor), 0.16, 0.26], TRIM, { p: [s * (3.2 + run / 2), floor / 2 + 0.98, z], r: [0, 0, -s * slope] });
    b.box([0.5, 1.6, 0.5], TAN, { p: [s * (3.2 + run + 0.15), 0.8, d / 2 - 0.5] });
    ribbed(b, [s * (3.2 + run + 0.15), 1.7, d / 2 - 0.5], 0.28, 6);
  }
  b.box([6.4, 0.14, 0.24], TRIM, { p: [0, floor + 0.95, d / 2 - 0.5] });
  for (let x = -3; x <= 3; x += 0.4) b.cylinder(0.07, 0.1, 0.85, CREAM, { p: [x, floor + 0.45, d / 2 - 0.5] }, 6);

  // The grey iron fence along the yard, open at the foot of each stair.
  diamondRail(b, -3.1, 3.1, d / 2);
  for (const s of [-1, 1]) diamondRail(b, Math.min(s * 5.4, s * (hw - 0.4)), Math.max(s * 5.4, s * (hw - 0.4)), d / 2);

  // The entrance upstairs, and the raised parapet that carries the name.
  b.group({ p: [0, floor, wall - 0.05] }, () => {
    for (const x of [-2.9, 2.9]) {
      b.box([0.8, 6.4, 0.9], TAN, { p: [x, 3.2, 0] });
      b.box([1, 0.3, 1.1], WHITE, { p: [x, 6.5, 0] });
      ribbed(b, [x, 6.6, 0], 0.46, 8);
    }
    for (const [x, h] of [[-1.55, 2.5], [0, 2.9], [1.55, 2.5]]) pointed(b, x, 0, 1.05, h, WHITE, "#4a3322");
    b.box([5.2, 1.55, 0.7], TAN, { p: [0, 5.1, 0] });
    b.box([5.6, 0.28, 0.9], WHITE, { p: [0, 5.98, 0] });
    b.cone(2.4, 1, TAN, { p: [0, 6.6, 0], s: [1, 1, 0.14] }, 3);
  });
}

/** The tall open tower of bare concrete: four legs and floor after floor of openings. */
function minaret(b: Builder) {
  const concrete = "#b7ae9a";
  const half = 1.35;
  b.box([3.4, 0.9, 3.4], TRIM, { p: [0, 0.45, 0] });
  const floors = 8;
  const each = 2.9;
  for (let i = 0; i < floors; i++) {
    const y = 0.9 + i * each;
    const r = half * (1 - i * 0.035);
    for (const x of [-r, r]) for (const z of [-r, r]) b.box([0.32, each, 0.32], concrete, { p: [x, y + each / 2, z] });
    b.box([r * 2 + 0.55, 0.22, r * 2 + 0.55], "#cfc7b4", { p: [0, y + each, 0] });
    for (const side of [0, 1, 2, 3] as const) {
      face(b, side, r, r, () => {
        b.box([0.14, each, 0.14], concrete, { p: [0, y + each / 2, 0] });
        b.box([r * 2, 0.1, 0.1], concrete, { p: [0, y + 0.95, 0] });
      });
    }
    // The stair core inside.
    b.cylinder(0.3, 0.3, each, "#8f8878", { p: [0, y + each / 2, 0] }, 8);
  }
  const top = 0.9 + floors * each;
  parapet(b, top + 0.1, 1.45, 1.45, concrete);
  b.cylinder(0.8, 0.9, 1.6, CREAM, { p: [0, top + 1, 0] }, 8);
  ribbed(b, [0, top + 1.8, 0], 0.85, 8);
}

/** A walled building with a hip roof: the plain part most landmarks share. +z is its front. */
function hall(b: Builder, w: number, d: number, height: number, wall: string, roof: string, windows = true) {
  b.box([w, height + 1, d], wall, { p: [0, height / 2 - 0.5, 0] });
  b.box([w + 0.25, 0.45, d + 0.25], "#8d8475", { p: [0, 0.2, 0] });
  b.roof(w + 1, d + 1, 2, Math.max(1, w - d * 0.7), roof, { p: [0, height, 0] });
  if (!windows) return;
  for (const side of [0, 1, 2, 3] as const) {
    face(b, side, w / 2, d / 2, (length) => {
      const n = Math.max(1, Math.floor((length - 1.5) / 2.4));
      for (let i = 0; i < n; i++) {
        const x = (i - (n - 1) / 2) * 2.4;
        if (side === 0 && n % 2 && i === (n - 1) / 2) {
          b.box([1.2, 2.3, 0.08], "#5d3a22", { p: [x, 1.15, 0.02] });
          continue;
        }
        b.box([1.1, 1.15, 0.08], WHITE, { p: [x, 1.8, 0.02] });
        b.box([0.9, 0.95, 0.06], "#3f6272", { p: [x, 1.8, 0.05] });
        b.box([0.06, 0.95, 0.04], WHITE, { p: [x, 1.8, 0.09] });
      }
    });
  }
}

/** A roof whose ridge ends sweep up to points, in steps, like a gonjong. */
function horns(b: Builder, w: number, d: number, y: number, color: string) {
  b.roof(w, d, 1.5, w * 0.7, color, { p: [0, y, 0] });
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      b.box([w * 0.13, 0.55 - i * 0.09, d * 0.3 - i * d * 0.06], color, { p: [s * (w * 0.28 + i * w * 0.085), y + 1.35 + i * i * 0.13, 0], r: [0, 0, s * (0.2 + i * 0.16)] });
    }
    b.cylinder(0.04, 0.06, 0.9, GOLD, { p: [s * w * 0.58, y + 3, 0], r: [0, 0, -s * 0.5] }, 4);
  }
}

/** A horn sweeping up and out from a ridge end, tapering to a point. */
function horn(b: Builder, x: number, y: number, z: number, way: number, reach: number, lift: number, color: string) {
  const at = (t: number): [number, number] => [x + way * reach * t, y + lift * t * t];
  for (let i = 0; i < 6; i++) {
    const [ax, ay] = at(i / 6);
    const [bx, by] = at((i + 1) / 6);
    b.box([Math.hypot(bx - ax, by - ay) + 0.12, 0.62 - i * 0.095, 0.7 - i * 0.1], color, { p: [(ax + bx) / 2, (ay + by) / 2, z], r: [0, 0, Math.atan2(by - ay, bx - ax)] });
  }
  const [tx, ty] = at(1);
  b.cylinder(0.03, 0.05, 0.9, GOLD, { p: [tx + way * 0.1, ty + 0.4, z], r: [0, 0, -way * 0.4] }, 5);
}

/** Kantor Wali Nagari: two storeys under grey-green gonjong, a tall red gable over the door. */
function walinagari(b: Builder, w: number, d: number) {
  const roof = "#8d9a92";
  const red = "#8e2f28";
  const wall = "#d99a5c";
  b.box([w, 3.4, d], "#efe3c8", { p: [0, 1.4, 0] });
  b.box([w + 0.2, 3, d + 0.2], wall, { p: [0, 4.6, 0] });
  b.box([w + 0.5, 0.3, d + 0.5], red, { p: [0, 3.1, 0] });
  b.box([w + 0.5, 0.22, d + 0.5], red, { p: [0, 6.1, 0] });
  for (let x = -w / 2 + 1.1; x < w / 2 - 0.5; x += 1.7) {
    if (Math.abs(x) < 2.4) continue;
    for (const y of [1.7, 4.5]) {
      b.box([1.15, 1.35, 0.12], red, { p: [x, y, d / 2 + 0.08] });
      b.box([0.92, 1.12, 0.08], "#35505c", { p: [x, y, d / 2 + 0.13] });
      b.box([0.07, 1.12, 0.05], "#efe3c8", { p: [x, y, d / 2 + 0.18] });
    }
  }
  // The middle bay stands forward, with its own gable and horns.
  b.box([4.6, 6.2, 1], "#c9684a", { p: [0, 3, d / 2 + 0.3] });
  b.box([2.2, 2.5, 0.1], "#4a2c1c", { p: [0, 1.25, d / 2 + 0.82] });
  for (const x of [-1.35, 0, 1.35]) {
    b.box([1.05, 1.3, 0.12], "#efe3c8", { p: [x, 4.5, d / 2 + 0.83] });
    b.box([0.85, 1.1, 0.08], "#35505c", { p: [x, 4.5, d / 2 + 0.89] });
  }
  for (const x of [-2.15, 2.15]) b.cylinder(0.14, 0.16, 3.1, "#efe3c8", { p: [x, 1.55, d / 2 + 1.25] }, 8);
  b.box([5, 0.2, 1.7], red, { p: [0, 3.15, d / 2 + 0.9] });
  b.cone(2.9, 2.7, red, { p: [0, 7.5, d / 2 + 0.55], s: [1.05, 1, 0.14] }, 4);
  b.cone(1.6, 1.4, "#d9a62e", { p: [0, 7.2, d / 2 + 0.78], s: [1.05, 1, 0.08] }, 4);
  for (const way of [-1, 1]) horn(b, way * 0.4, 8.3, d / 2 + 0.55, way, 2.7, 2.6, roof);
  b.cylinder(0.04, 0.07, 1.6, GOLD, { p: [0, 9.6, d / 2 + 0.55] }, 5);
  // The long roofs either side, each tier ending higher than the one within.
  b.roof(w + 0.9, d + 0.9, 1.6, w * 0.72, roof, { p: [0, 6.2, 0] });
  b.roof(w * 0.62, d * 0.7, 1.4, w * 0.42, roof, { p: [0, 7.2, 0] });
  for (const way of [-1, 1]) {
    horn(b, way * w * 0.34, 7.6, 0, way, w * 0.22, 2.3, roof);
    horn(b, way * w * 0.18, 8.4, 0, way, w * 0.16, 2.5, roof);
  }
  // Name boards by the door.
  for (let i = 0; i < 4; i++) b.box([1.5, 0.45, 0.08], "#f3efe0", { p: [w / 2 - 1.1, 1 + i * 0.6, d / 2 + 0.16] });
}

export function landmarks() {
  const signs: Sign[] = [];
  const groups = new Map<string, Builder>();
  const group = (name: string) => groups.get(name) ?? groups.set(name, new Builder()).get(name)!;

  /** Draws on a footprint; inside, +z is the front and y starts at the ground. */
  const place = (name: string, rect: readonly [number, number, number, number, number], draw: (b: Builder, w: number, d: number) => void) => {
    const [x, z, w, d, turn] = rect;
    const b = group(name);
    b.group({ p: [x, groundY(x, z), z], r: [0, turn, 0] }, () => draw(b, w, d));
  };
  const sign = (key: string, rect: readonly [number, number, number, number, number], text: string, lz: number, y: number, width: number, color = "#ffffff", background = "#1b5e20") => {
    const [x, z] = onRect(rect, 0, lz);
    signs.push({ key, text, position: [x, groundY(rect[0], rect[1]) + y, z], turn: rect[4], width, color, background });
  };

  place("masjid", MOSQUE, rambuti);
  place("masjid", MINARET, minaret);
  sign("masjid", MOSQUE, "MASJID JAMI' RAMBUTI", MOSQUE[3] / 2 - 3.82, 9.7, 4.9, "#f7d774", "#3b2a14");


  const office = facingCompass(SPOTS.walinagari, 90);
  place("pusat", office, walinagari);
  sign("walinagari", office, "KANTOR WALI NAGARI", office[3] / 2 + 1.55, 3.25, 5.4, "#fff8e1", "#7a2e22");

  for (const block of FITTED.blocks) {
    const info = OBSERVED[block.building];
    if (info && !info.hero) place("pusat", facingCompass(block.rect, info.front), (b, w, d) => observed(b, info, w, d));
  }
  // The walk between the mosque and the turquoise house: paving squares and a diamond rail.
  place("masjid", MOSQUE, (b, w, d) => {
    // Local -x is east.
    for (let i = 0; i < 17; i++) for (let j = 0; j < 3; j++) b.box([0.95, 0.06, 1.25], (i + j) % 3 ? "#c9a196" : "#b0b0a6", { p: [-w / 2 - 1.4 - j, 0.12, -d / 2 + 1 + i * 1.3] });
    b.group({ r: [0, Math.PI / 2, 0] }, () => diamondRail(b, -d / 2 + 0.5, d / 2 - 3, -w / 2 - 0.55, "#e9e6dc", 0.1));
  });

  // SD 16: long green walls under red roofs, and the flag.
  SCHOOL.forEach((r, i) =>
    place("sekolah", facing(r), (b, w, d) => {
      hall(b, w, d, 3.2, i % 2 ? "#dfe9cf" : "#7fae6b", "#b23a2e");
      b.box([w, 0.18, 1.6], "#b23a2e", { p: [0, 2.9, d / 2 + 0.7], r: [0.14, 0, 0] });
      for (let x = -w / 2 + 0.2; x <= w / 2; x += 3) b.box([0.14, 2.9, 0.14], WHITE, { p: [x, 1.45, d / 2 + 1.35] });
    }),
  );
  if (SCHOOL.length) {
    const r = facing(SCHOOL.reduce((a, b) => (b[2] * b[3] > a[2] * a[3] ? b : a)));
    sign("sekolah", r, "SD NEGERI 16", r[3] / 2 + 1.55, 2.55, 3.6, "#ffffff", "#2e6b3a");
  }
  const school = group("sekolah");
  const fy = groundY(FIELD.x, FIELD.z);
  // Field markings and the two goals.
  for (const [x, z, w, d] of [
    [0, -FIELD.d / 2, FIELD.w, 0.18],
    [0, FIELD.d / 2, FIELD.w, 0.18],
    [-FIELD.w / 2, 0, 0.18, FIELD.d],
    [FIELD.w / 2, 0, 0.18, FIELD.d],
    [0, 0, FIELD.w, 0.14],
  ]) {
    school.box([w, 0.04, d], "#eef0e2", { p: [FIELD.x + x, fy + 0.13, FIELD.z + z] });
  }
  school.add(new THREE.TorusGeometry(5, 0.08, 3, 32), "#eef0e2", { p: [FIELD.x, fy + 0.13, FIELD.z], r: [Math.PI / 2, 0, 0] });
  for (const s of [-1, 1]) {
    const z = FIELD.z + (s * FIELD.d) / 2;
    for (const x of [-4, 4]) school.cylinder(0.09, 0.09, 2.4, WHITE, { p: [FIELD.x + x, fy + 1.2, z] }, 6);
    school.box([8.2, 0.16, 0.16], WHITE, { p: [FIELD.x, fy + 2.4, z] });
    for (let x = -4; x <= 4; x += 0.8) school.box([0.03, 2.5, 0.03], "#c8ccc4", { p: [FIELD.x + x, fy + 1.2, z + s * 0.5], r: [-s * 0.38, 0, 0] });
  }

  // Masjid Jami' Tabek Sarojo: tiered red roofs and an eight-sided tower.
  place("utara", facing(SPOTS.tabek), (b, w, d) => {
    hall(b, w, d, 4.2, WHITE, "#b23a2e");
    b.box([w * 0.55, 1.6, d * 0.55], WHITE, { p: [0, 5.8, 0] });
    b.roof(w * 0.72, d * 0.72, 1.9, w * 0.2, "#b23a2e", { p: [0, 6.5, 0] });
    b.box([w * 0.28, 1.3, d * 0.28], WHITE, { p: [0, 8.4, 0] });
    b.roof(w * 0.42, d * 0.42, 2, 0.4, "#b23a2e", { p: [0, 9, 0] });
    dome(b, [0, 10.7, 0], 0.7, SILVER, 8);
    b.cylinder(1.3, 1.5, 12, WHITE, { p: [w / 2 - 0.6, 6, d / 2 - 0.6] }, 8);
    for (const y of [7, 11]) b.cylinder(1.8, 1.8, 0.3, "#b23a2e", { p: [w / 2 - 0.6, y, d / 2 - 0.6] }, 8);
    dome(b, [w / 2 - 0.6, 12, d / 2 - 0.6], 1.4, SILVER, 12);
  });
  sign("tabek", facing(SPOTS.tabek), "MASJID JAMI' TABEK SAROJO", facing(SPOTS.tabek)[3] / 2 + 0.2, 3.5, 7);

  place("utara", facing(SPOTS.mushala), (b, w, d) => {
    hall(b, w, d, 3, WHITE, "#8d9094");
    b.cylinder(1.3, 1.5, 1.4, WHITE, { p: [0, 4.6, 0] }, 8);
    dome(b, [0, 5.3, 0], 1.3, "#b23a2e", 12);
    b.box([w, 0.1, 2.2], "#3f8f5f", { p: [0, 2.8, d / 2 + 1], r: [0.14, 0, 0] });
    for (const x of [-w / 2 + 0.2, w / 2 - 0.2]) b.box([0.12, 2.7, 0.12], WHITE, { p: [x, 1.35, d / 2 + 1.95] });
  });
  sign("mushala", facing(SPOTS.mushala), "MUSHALA", facing(SPOTS.mushala)[3] / 2 + 0.2, 2.45, 3);

  place("utara", facing(SPOTS.posyandu), (b, w, d) => hall(b, w, d, 2.8, "#bfe0c4", "#4f7d52"));
  sign("posyandu", facing(SPOTS.posyandu), "POSYANDU", facing(SPOTS.posyandu)[3] / 2 + 0.2, 2.45, 3);

  place("timur", facing(SPOTS.surau), (b, w, d) => {
    hall(b, w, d, 3, STONE, "#7d5a3a");
    b.box([w * 0.7, 2.6, d * 0.7], STONE, { p: [0, 5.2, 0] });
    for (const x of [-w * 0.2, 0, w * 0.2]) arched(b, x, 4.5, d * 0.35 + 0.02, 0.8, 1);
    b.roof(w * 0.82, d * 0.82, 1.1, w * 0.3, "#7d5a3a", { p: [0, 6.5, 0] });
    dome(b, [0, 7.4, 0], 1.2, GOLD, 12);
  });
  sign("surau", facing(SPOTS.surau), "SURAU SAWAH", facing(SPOTS.surau)[3] / 2 + 0.2, 2.6, 3.6);

  place("timur", LAPAU, (b, w, d) => {
    b.box([w, 3, 0.2], "#4fa3a8", { p: [0, 1.5, -d / 2] });
    for (const s of [-1, 1]) b.box([0.2, 3, d], "#3f8f95", { p: [(s * w) / 2, 1.5, 0] });
    for (let x = -w / 2 + 0.5; x < w / 2; x += 0.6) b.box([0.06, 2.9, 0.06], "#3f8f95", { p: [x, 1.5, -d / 2 + 0.14] });
    for (const s of [-1, 1]) b.box([0.18, 3, 0.18], WOOD, { p: [s * (w / 2 - 0.1), 1.5, d / 2] });
    b.roof(w + 1.4, d + 2.4, 1.5, w * 0.6, "#8a4a35", { p: [0, 3, 0.3] });
    b.box([w - 1.6, 1, 0.7], "#8a5a34", { p: [0, 0.5, d / 2 - 0.5] });
    ["#e53935", "#fbc02d", "#43a047", "#f5f0e6", "#c98a3c"].forEach((color, i) => {
      b.cylinder(0.2, 0.2, 0.42, color, { p: [-1.6 + i * 0.8, 1.22, d / 2 - 0.5] }, 8);
      b.cylinder(0.21, 0.21, 0.08, "#d0d4d6", { p: [-1.6 + i * 0.8, 1.47, d / 2 - 0.5] }, 8);
    });
    // Hanging snacks and a lamp.
    for (let x = -2; x <= 2; x += 0.5) b.box([0.18, 0.34, 0.08], ["#e53935", "#fbc02d", "#43a047"][Math.abs(Math.round(x * 2)) % 3], { p: [x, 2.35, d / 2 - 0.2] });
    b.blob(0.16, "#ffe59a", { p: [0, 2.6, d / 2 + 0.6] });
    // The bench everyone sits on, and a table with a glass of kawa.
    b.box([w * 0.7, 0.12, 0.45], WOOD, { p: [0, 0.55, d / 2 + 1.1] });
    for (const s of [-1, 1]) b.box([0.14, 0.55, 0.4], WOOD, { p: [s * w * 0.3, 0.27, d / 2 + 1.1] });
    b.box([1.2, 0.08, 0.8], "#8a5a34", { p: [w * 0.25, 0.75, d / 2 + 2.1] });
    b.box([0.12, 0.75, 0.12], WOOD, { p: [w * 0.25, 0.37, d / 2 + 2.1] });
    b.cylinder(0.07, 0.06, 0.16, "#e8d5b0", { p: [w * 0.25, 0.87, d / 2 + 2.1] }, 6);
  });
  sign("lapau", LAPAU, "LAPAU KELOK", LAPAU[3] / 2 + 0.16, 2.8, 5, "#fff8e1");

  const toko = facing(LANDMARKS.toko);
  place("barat", toko, (b, w, d) => {
    hall(b, w, d, 3.4, "#f2dfe4", "#8e4a63", false);
    b.box([2.2, 2.4, 0.1], "#5d3a4a", { p: [0, 1.2, d / 2 + 0.02] });
    for (const s of [-1, 1]) {
      b.box([w * 0.26, 1.9, 0.08], "#a9cbdc", { p: [s * w * 0.3, 1.5, d / 2 + 0.02] });
      // Shirts on show.
      for (let i = -1; i <= 1; i++) b.box([0.55, 0.8, 0.12], ["#e53935", "#fbc02d", "#1e88e5"][i + 1], { p: [s * w * 0.3 + i * 0.75, 1.5, d / 2 + 0.1] });
    }
    b.box([w + 0.4, 0.14, 1.5], "#8e4a63", { p: [0, 2.75, d / 2 + 0.7], r: [0.16, 0, 0] });
  });
  sign("toko", toko, "TOKO PAKAIAN", toko[3] / 2 + 0.16, 3.15, Math.min(6, toko[2]), "#8e2451", "#ffffff");

  // The welcome arch over the eastern road.
  const gate = roadAt(340, 72);
  const along = roadAt(gate.x - 3, gate.z);
  const turn = Math.atan2(along.x - gate.x, along.z - gate.z);
  const gapura: [number, number, number, number, number] = [gate.x, gate.z, (gate.half + 1) * 2, 0.8, turn];
  place("timur", gapura, (b, w) => {
    for (const s of [-1, 1]) {
      b.box([0.7, 5, 0.7], STONE, { p: [(s * w) / 2, 2.5, 0] });
      b.box([0.9, 0.5, 0.9], "#8e3b2f", { p: [(s * w) / 2, 0.25, 0] });
    }
    b.box([w + 1.2, 1, 0.45], "#f2e6c8", { p: [0, 5.2, 0] });
    horns(b, w + 2.4, 1.6, 5.7, "#8e3b2f");
  });
  sign("gapura-a", gapura, "SELAMAT DATANG", 0.27, 5.2, 4.2, "#fff8e1", "#7a2e22");
  sign("gapura-b", [gapura[0], gapura[1], gapura[2], 0.8, turn + Math.PI], "SELAMAT JALAN", 0.27, 5.2, 4.2, "#fff8e1", "#7a2e22");

  bridge(group("jembatan"));

  const meshes = [...groups].map(([key, b]) => ({ key, geometry: b.build() }));
  return { meshes, signs };
}

/** The narrow suspension bridge over the Batang Sianok: white deck, mesh sides, cables. */
const STEEL = { rail: "#dfe3e4", deck: ["#eceae2", "#dcdad2"], beam: "#e9e9e2", rope: "#6f767c", post: "#c94a3a" };

export function bridge(b: Builder, tone = STEEL) {
  const [a, c] = BRIDGE;
  const length = Math.hypot(c[0] - a[0], c[1] - a[1]);
  const turn = Math.atan2(c[0] - a[0], c[1] - a[1]);
  const at = (t: number): Point => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t];
  const side: Point = [Math.cos(turn), -Math.sin(turn)];
  /** A bar between two points anywhere in space. */
  const bar = (from: Vec3, to: Vec3, thick: number, color: string) => {
    const [dx, dy, dz] = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
    const flat = Math.hypot(dx, dz);
    b.group({ p: [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2], r: [0, Math.atan2(dx, dz), 0] }, () =>
      b.box([thick, thick, Math.hypot(flat, dy)], color, { r: [-Math.atan2(dy, flat), 0, 0] }),
    );
  };
  const point = (t: number, s: number, up: number): Vec3 => {
    const [x, z] = at(t);
    return [x + side[0] * s, deckY(x, z)! + up, z + side[1] * s];
  };
  const n = Math.round(length / 2.5);
  const ends = [deckY(...at(0))!, deckY(...at(1))!];
  const tower = 9;
  const cable = (t: number) => ends[0] + (ends[1] - ends[0]) * t + 1.6 + (tower - 1.6) * (2 * t - 1) ** 2;
  for (let i = 0; i < n; i++) {
    const [t0, t1] = [i / n, (i + 1) / n];
    bar(point(t0, 0, -0.02), point(t1, 0, -0.02), 0.14, tone.rope);
    const [p0, p1] = [point(t0, 0, 0.06), point(t1, 0, 0.06)];
    bar(p0, p1, 0.1, tone.beam);
    for (const s of [-BRIDGE_HALF, BRIDGE_HALF]) {
      bar(point(t0, s, 0), point(t1, s, 0), 0.18, tone.beam);
      bar(point(t0, s, 1.15), point(t1, s, 1.15), 0.09, tone.rail);
      bar(point(t0, s, 0.15), point(t1, s, 1.1), 0.025, tone.rope);
      bar(point(t0, s, 1.1), point(t1, s, 0.15), 0.025, tone.rope);
      bar(point(t0, s, 0), point(t0, s, 1.2), 0.09, tone.rail);
      const top = (t: number): Vec3 => {
        const [x, , z] = point(t, s, 0);
        return [x, cable(t), z];
      };
      bar(top(t0), top(t1), 0.11, tone.rope);
      bar(point(t0, s, 1.2), top(t0), 0.035, tone.rope);
    }
  }
  // White deck plates, then the towers and their anchors.
  for (let i = 0; i < n * 2; i++) {
    const [t0, t1] = [i / (n * 2), (i + 1) / (n * 2)];
    const [p, q] = [point(t0, 0, -0.04), point(t1, 0, -0.04)];
    const flat = Math.hypot(q[0] - p[0], q[2] - p[2]);
    b.group({ p: [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2], r: [0, turn, 0] }, () =>
      b.box([BRIDGE_HALF * 2, 0.08, flat * 0.94], tone.deck[i % 2], { r: [-Math.atan2(q[1] - p[1], flat), 0, 0] }),
    );
  }
  for (const [t, back] of [
    [0, -0.06],
    [1, 1.06],
  ]) {
    for (const s of [-BRIDGE_HALF - 0.25, BRIDGE_HALF + 0.25]) {
      const [x, z] = at(t);
      const [px, pz] = [x + side[0] * s, z + side[1] * s];
      const y = ends[t];
      bar([px, y - 3, pz], [px, y + tower + 0.3, pz], 0.42, tone.post);
      const [ax, az] = at(back);
      bar([px, y + tower, pz], [ax + side[0] * s, groundY(ax + side[0] * s, az + side[1] * s), az + side[1] * s], 0.09, tone.rope);
    }
    const [x, z] = at(t);
    b.group({ p: [x, ends[t] + tower - 0.6, z], r: [0, turn, 0] }, () => b.box([BRIDGE_HALF * 2 + 0.9, 0.35, 0.35], tone.post));
  }
}
