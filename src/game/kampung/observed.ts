/** The walls, doors and verandas of the buildings modelled from observation. +z is the front. */
import * as THREE from "three";
import type { Builder } from "@/game/environment/builder";
import type { Observed } from "@/shared/kampung/observed";

const WHITE = "#f1eee4";
const WOOD = "#6a432a";
const DARK = "#3b3d40";

/** Draws on one wall: inside, +z points out of it and x runs along it. */
function on(b: Builder, side: number, w: number, d: number, draw: (length: number) => void) {
  const turn = (side * Math.PI) / 2;
  const out = side % 2 ? w / 2 : d / 2;
  b.group({ p: [Math.sin(turn) * out, 0, Math.cos(turn) * out], r: [0, turn, 0] }, () => draw(side % 2 ? d : w));
}

/** A window of several panes in a painted frame. */
function panes(b: Builder, x: number, y: number, w: number, h: number, frame: string, glass = "#33505c") {
  b.box([w + 0.18, h + 0.18, 0.08], frame, { p: [x, y, 0.02] });
  b.box([w, h, 0.05], glass, { p: [x, y, 0.06] });
  const across = Math.max(2, Math.round(w / 0.38));
  for (let i = 1; i < across; i++) b.box([0.05, h, 0.04], frame, { p: [x - w / 2 + (i * w) / across, y, 0.1] });
  b.box([w, 0.05, 0.04], frame, { p: [x, y + h * 0.22, 0.1] });
}

/** A panelled door under a slatted vent. */
function door(b: Builder, x: number, color: string, frame: string) {
  b.box([1.2, 2.25, 0.08], frame, { p: [x, 1.12, 0.02] });
  b.box([1, 2.1, 0.06], color, { p: [x, 1.07, 0.06] });
  for (const y of [0.55, 1.5]) for (const dx of [-0.23, 0.23]) b.box([0.32, 0.65, 0.03], frame, { p: [x + dx, y, 0.1] });
  for (let i = 0; i < 5; i++) b.box([1.1, 0.06, 0.06], frame, { p: [x, 2.36 + i * 0.11, 0.05] });
}

/** Iron railing with a row of diamonds, seen along the Masjid Rambuti walk. */
export function diamondRail(b: Builder, x0: number, x1: number, z: number, color = WHITE, y = 0) {
  const length = x1 - x0;
  for (const h of [0.15, 0.95]) b.box([length, 0.06, 0.05], DARK, { p: [(x0 + x1) / 2, y + h, z] });
  const n = Math.max(1, Math.round(length / 0.45));
  for (let i = 0; i <= n; i++) {
    const x = x0 + (i * length) / n;
    b.box([0.035, 0.95, 0.035], DARK, { p: [x, y + 0.48, z] });
    if (i < n) b.add(new THREE.OctahedronGeometry(0.15), color, { p: [x + length / n / 2, y + 0.55, z], s: [0.75, 1.75, 0.12] });
  }
}

/** Turquoise two-storey house with white pillars and a balcony, east of the mosque. */
function biru(b: Builder, w: number, d: number, height: number) {
  const wall = "#2fa0ae";
  const half = height / 2;
  const deep = 1.5;
  b.box([w, height + 0.6, d - deep], wall, { p: [0, height / 2 - 0.3, -deep / 2] });
  b.box([w, 0.4, deep], "#d9d5ca", { p: [0, 0.2, d / 2 - deep / 2] });
  b.box([w, 0.1, 1.8], "#b9b3a6", { p: [0, 0.14, d / 2 + 0.9] });
  b.box([w + 0.3, 0.22, deep + 0.2], WHITE, { p: [0, half, d / 2 - deep / 2] });
  b.box([w + 0.3, 0.3, deep + 0.2], WHITE, { p: [0, height - 0.1, d / 2 - deep / 2] });
  const bays = Math.max(3, Math.round(w / 3.4));
  const bay = w / bays;
  for (let i = 0; i <= bays; i++) b.box([0.34, height, 0.34], WHITE, { p: [-w / 2 + i * bay, height / 2, d / 2 - 0.18] });
  b.group({ p: [0, 0, d / 2 - deep] }, () => {
    for (let i = 0; i < bays; i++) {
      const x = -w / 2 + (i + 0.5) * bay;
      if (i % 2) panes(b, x, 1.6, Math.min(1.7, bay - 0.8), 1.3, WHITE);
      else door(b, x, "#e9e7df", "#cfd3cf");
      panes(b, x, half + 1.5, Math.min(1.5, bay - 1), 1.2, WHITE);
    }
  });
  for (let i = 0; i < bays; i++) {
    const x0 = -w / 2 + i * bay;
    // Ground veranda railing, open at the middle bay; turquoise balusters upstairs.
    if (i !== Math.floor(bays / 2)) diamondRail(b, x0 + 0.2, x0 + bay - 0.2, d / 2 - 0.1, WHITE, 0.4);
    for (let k = 0; k < 3; k++) {
      const x = x0 + 0.6 + k * 0.55;
      b.cylinder(0.17, 0.12, 0.3, "#b0603f", { p: [x, 0.55, d / 2 - 0.42] }, 7);
      b.blob(0.22, k % 2 ? "#4f8a3c" : "#3f7034", { p: [x, 0.85, d / 2 - 0.42] });
    }
    b.box([bay, 0.12, 0.14], "#3f8fa0", { p: [x0 + bay / 2, half + 1, d / 2 - 0.1] });
    for (let x = x0 + 0.3; x < x0 + bay - 0.2; x += 0.24) b.cylinder(0.05, 0.08, 0.8, "#5fb8c4", { p: [x, half + 0.52, d / 2 - 0.1] }, 6);
  }
  // White diamonds set into the side walls.
  for (const side of [1, 3]) {
    on(b, side, w, d - deep * 0, (length) => {
      for (let x = -length / 2 + 2.2; x < length / 2 - 2; x += 2.8) b.box([0.55, 0.55, 0.06], WHITE, { p: [x, half + 1.4, 0.02], r: [0, 0, Math.PI / 4] });
    });
  }
}

/** Unplastered grey house with timber windows, south of the mosque. */
function abu(b: Builder, w: number, d: number, height: number) {
  b.box([w, height + 0.8, d], "#8b8b86", { p: [0, height / 2 - 0.4, 0] });
  b.box([w + 0.12, 0.3, d + 0.12], "#6f6d66", { p: [0, 0.2, 0] });
  on(b, 0, w, d, (length) => {
    panes(b, -length * 0.18, 1.55, Math.min(2.1, length * 0.28), 1.35, WOOD, "#24333a");
    door(b, length * 0.18, "#7a4c30", "#5a3822");
    for (const x of [-length * 0.24, -length * 0.1, length * 0.14]) b.box([0.22, 0.22, 0.04], "#2d2d2a", { p: [x, 2.75, 0.02], r: [0, 0, Math.PI / 4] });
  });
  for (const side of [1, 2, 3]) on(b, side, w, d, () => panes(b, 0, 1.55, 1.2, 1.1, WOOD, "#24333a"));
  // The gable end over the door is left in the same grey.
  b.cone(w * 0.36, 1.1, "#83837e", { p: [0, height + 0.5, d / 2 - 0.12], s: [1.35, 1, 0.08] }, 4);
}

/** White two-storey corner house with a peach floor band and balcony, north of the yard. */
function peach(b: Builder, w: number, d: number, height: number) {
  const half = height / 2;
  b.box([w, height + 0.6, d], "#f0ede5", { p: [0, height / 2 - 0.3, 0] });
  b.box([w + 0.1, 0.45, d + 0.1], "#c98a86", { p: [0, 0.22, 0] });
  b.box([w + 0.7, 0.55, d + 0.7], "#e8a58a", { p: [0, half + 0.1, 0] });
  b.box([w + 0.2, 0.35, d + 0.2], "#e8a58a", { p: [0, height - 0.1, 0] });
  for (const side of [0, 1, 2, 3]) {
    on(b, side, w, d, (length) => {
      if (side === 0 && length > 3) {
        door(b, length * 0.24, "#6f8796", "#55707f");
        panes(b, -length * 0.18, 1.5, Math.min(1.8, length * 0.4), 1.4, "#6f8796");
        for (const x of [-length * 0.3, -length * 0.08, length * 0.24]) {
          b.box([0.55, 0.45, 0.05], "#6f9fc4", { p: [x, 2.62, 0.02] });
          b.box([0.22, 0.22, 0.04], "#f0ede5", { p: [x, 2.62, 0.06], r: [0, 0, Math.PI / 4] });
        }
      } else panes(b, 0, 1.5, Math.min(1.2, length - 1), 1.2, "#6f8796");
      panes(b, 0, half + 1.5, Math.min(2.4, length - 1), 1.3, "#6f8796");
      diamondRail(b, -length / 2 - 0.3, length / 2 + 0.3, 0.33, "#9fb4c2", half + 0.35);
    });
  }
}

/** A long single-storey stall row: boards, open counters, a deep sheet awning and benches. */
function lapau(b: Builder, w: number, d: number, height: number, color: string) {
  b.box([w, height + 0.6, d], color, { p: [0, height / 2 - 0.3, 0] });
  b.box([w + 0.14, 0.55, d + 0.14], "#c4636a", { p: [0, 0.22, 0] });
  for (const side of [0, 1, 3]) {
    on(b, side, w, d, (length) => {
      for (let x = -length / 2 + 0.2; x < length / 2; x += 0.34) b.box([0.025, height - 0.55, 0.02], "#aaa396", { p: [x, height / 2 + 0.25, 0.01] });
    });
  }
  const bays = Math.max(2, Math.round(w / 2.6));
  const bay = w / bays;
  on(b, 0, w, d, () => {
    for (let i = 0; i < bays; i++) {
      const x = -w / 2 + (i + 0.5) * bay;
      if (i % 3 === 0) door(b, x, "#4f8f7a", "#3f7462");
      else {
        // An open shutter with goods on the sill.
        b.box([bay - 0.5, 1.25, 0.08], "#241b14", { p: [x, 1.55, 0.02] });
        b.box([bay - 0.4, 0.1, 0.35], WOOD, { p: [x, 0.92, 0.18] });
        for (let j = 0; j < Math.floor((bay - 0.6) / 0.28); j++) b.box([0.2, 0.3 + (j % 3) * 0.08, 0.18], ["#d9452f", "#e8b32a", "#3f8f5f", "#e6e2d6"][j % 4], { p: [x - bay / 2 + 0.4 + j * 0.28, 1.14, 0.14] });
        b.box([bay - 0.5, 0.5, 0.05], color, { p: [x, 2.42, 0.3], r: [-0.9, 0, 0] });
      }
    }
  });
  // Awning on timber posts, then a bench and a table under it.
  b.group({ p: [0, 0, d / 2] }, () => {
    b.box([w + 0.4, 0.07, 1.6], "#8d5f4a", { p: [0, height - 0.05, 0.72], r: [0.2, 0, 0] });
    for (let x = -w / 2; x <= w / 2 + 0.01; x += 0.32) b.box([0.07, 0.04, 1.6], "#a2735c", { p: [x, height, 0.72], r: [0.2, 0, 0] });
    for (let i = 0; i <= bays; i++) b.box([0.1, height - 0.25, 0.1], WOOD, { p: [-w / 2 + i * bay, (height - 0.25) / 2, 1.35] });
    for (const x of [-w * 0.24, w * 0.26]) {
      b.box([1.7, 0.09, 0.34], "#8a5a34", { p: [x, 0.48, 0.9] });
      for (const s of [-0.7, 0.7]) b.box([0.09, 0.46, 0.3], WOOD, { p: [x + s, 0.23, 0.9] });
    }
  });
}

/** Upper walls of bare corrugated zinc over a shuttered ground floor. */
function seng(b: Builder, w: number, d: number, height: number) {
  b.box([w, 3, d], "#8f8b80", { p: [0, 1.2, 0] });
  b.box([w + 0.1, height - 2.6, d + 0.1], "#b4bbbd", { p: [0, 2.7 + (height - 2.6) / 2, 0] });
  for (const side of [0, 1, 2, 3]) {
    on(b, side, w + 0.1, d + 0.1, (length) => {
      for (let x = -length / 2 + 0.12; x < length / 2; x += 0.24) b.box([0.09, height - 2.6, 0.03], "#99a1a4", { p: [x, 2.7 + (height - 2.6) / 2, 0.01] });
    });
  }
  on(b, 0, w, d, (length) => {
    b.box([length * 0.55, 2.2, 0.08], "#4a3526", { p: [-length * 0.12, 1.1, 0.02] });
    door(b, length * 0.32, "#7a4c30", "#5a3822");
    b.box([length + 0.6, 0.07, 1.7], "#a9adaa", { p: [0, 2.75, 0.8], r: [0.24, 0, 0] });
    for (let x = -length / 2 - 0.2; x <= length / 2 + 0.2; x += 0.3) b.box([0.08, 0.04, 1.7], x % 1.2 > 0.6 ? "#8d5f4a" : "#c2c6c3", { p: [x, 2.8, 0.8], r: [0.24, 0, 0] });
    for (const x of [-length / 2, length / 2]) b.box([0.1, 2.5, 0.1], WOOD, { p: [x, 1.25, 1.5] });
  });
}

export function observed(b: Builder, info: Observed, w: number, d: number) {
  if (info.style === "biru") biru(b, w, d, info.height);
  else if (info.style === "abu") abu(b, w, d, info.height);
  else if (info.style === "peach") peach(b, w, d, info.height);
  else if (info.style === "seng") seng(b, w, d, info.height);
  else lapau(b, w, d, info.height, info.wall!);
}
