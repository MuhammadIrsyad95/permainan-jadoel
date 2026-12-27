/**
 * The three buildings modelled as they are built: walls with thickness and real
 * openings, a timber roof frame under corrugated sheet, a footing and steps.
 * Which buildings and what they look like comes from Street View (see
 * shared/kampung/observed.ts); measurements the photographs cannot give are estimates.
 * +z is the front, the floor of the footprint is y = 0.
 */
import * as THREE from "three";
import { Builder } from "@/game/environment/builder";

export type Stuff = "plaster" | "sheet" | "wood" | "glass";
export type HeroStyle = "abu" | "peach" | "lapau";
type Parts = Record<Stuff, Builder>;

interface Hole {
  x: number;
  y: number;
  w: number;
  h: number;
  fill: "window" | "door" | "stall" | "vent";
  color?: string;
}

const THICK = 0.18;
const CONCRETE = "#9c968a";
const TIMBER = "#6b4730";
const IRON = "#33373a";
const GLASS = "#27414c";

/** A wall face `length` wide from `y0` to `y1`, cut round its openings. Its outer face is z = 0. */
function wall(p: Parts, stuff: Stuff, length: number, y0: number, y1: number, color: string, holes: Hole[], detail: boolean) {
  const slab = (x0: number, x1: number, a: number, b: number) => {
    if (x1 - x0 > 0.01 && b - a > 0.01) p[stuff].box([x1 - x0, b - a, THICK], color, { p: [(x0 + x1) / 2, (a + b) / 2, -THICK / 2] });
  };
  if (!detail) return slab(-length / 2, length / 2, y0, y1);
  let from = -length / 2;
  for (const hole of [...holes].sort((a, b) => a.x - b.x)) {
    const [left, right] = [hole.x - hole.w / 2, hole.x + hole.w / 2];
    slab(from, left, y0, y1);
    slab(left, right, y0, y0 + hole.y);
    slab(left, right, y0 + hole.y + hole.h, y1);
    opening(p, hole, y0);
    from = right;
  }
  slab(from, length / 2, y0, y1);
}

function opening(p: Parts, { x, y, w, h, fill, color }: Hole, y0: number) {
  const [base, mid] = [y0 + y, y0 + y + h / 2];
  const frame = (tone: string, z: number, deep = 0.09) => {
    for (const s of [-1, 1]) p.wood.box([0.08, h, deep], tone, { p: [x + s * (w / 2 - 0.04), mid, z] });
    for (const at of [base + 0.04, base + h - 0.04]) p.wood.box([w, 0.08, deep], tone, { p: [x, at, z] });
  };
  if (fill === "vent") {
    frame(CONCRETE, -0.04, 0.1);
    for (const r of [-1, 1]) p.plaster.box([w * 1.1, 0.04, 0.06], CONCRETE, { p: [x, mid, -0.06], r: [0, 0, (r * Math.PI) / 4] });
    p.glass.box([w, h, 0.02], "#14100c", { p: [x, mid, -THICK + 0.01] });
    return;
  }
  if (fill === "stall") {
    // A dark inside, a counter, goods, and the shutter propped open above.
    p.glass.box([w, h, 0.02], "#17110c", { p: [x, mid, -0.9] });
    for (const s of [-1, 1]) p.wood.box([0.03, h, 0.9], "#2b2018", { p: [x + (s * w) / 2, mid, -0.45] });
    p.wood.box([w, 0.03, 0.9], "#3a2c20", { p: [x, base, -0.45] });
    p.wood.box([w + 0.14, 0.07, 0.42], TIMBER, { p: [x, base - 0.02, 0.1] });
    for (const shelf of [base + 0.52, base + 0.94]) p.wood.box([w - 0.1, 0.04, 0.28], TIMBER, { p: [x, shelf, -0.7] });
    const goods = ["#b8432f", "#d69b2a", "#3f7d55", "#d8d3c4", "#8c5a3c"];
    let n = 0;
    for (const level of [base + 0.02, base + 0.54, base + 0.96]) {
      for (let at = x - w / 2 + 0.18; at < x + w / 2 - 0.1; at += 0.2, n++) {
        const tall = 0.16 + ((n * 7) % 5) * 0.035;
        p.plaster.cylinder(0.065, 0.075, tall, goods[(n * 3) % 5], { p: [at, level + tall / 2, level < base + 0.4 ? 0.05 : -0.7] }, 7);
      }
    }
    p.wood.box([w, 0.05, h * 0.55], color ?? "#4f8f7a", { p: [x, base + h + 0.14, h * 0.24], r: [-0.42, 0, 0] });
    for (const s of [-1, 1]) p.wood.box([0.025, 0.55, 0.025], IRON, { p: [x + s * (w / 2 - 0.1), base + h - 0.14, 0.24], r: [0.85, 0, 0] });
    return;
  }
  if (fill === "door") {
    frame(TIMBER, -0.08, 0.16);
    const leaf = (w - 0.16) / (w > 1.15 ? 2 : 1);
    for (let i = 0; i < (w > 1.15 ? 2 : 1); i++) {
      const at = x - (w - 0.16) / 2 + leaf * (i + 0.5);
      p.wood.box([leaf - 0.02, h - 0.55, 0.05], color ?? "#7a4c30", { p: [at, base + (h - 0.55) / 2, -0.12] });
      for (const [py, ph] of [[0.12, 0.6], [0.84, 0.72]]) p.wood.box([leaf - 0.2, ph, 0.035], color ?? "#86573a", { p: [at, base + py + ph / 2, -0.085] });
      p.glass.box([0.04, 0.12, 0.05], "#b9a15a", { p: [at + (i ? -1 : 1) * (leaf / 2 - 0.09), base + 1.02, -0.07] });
    }
    // Slatted light over the door.
    p.wood.box([w - 0.14, 0.07, 0.09], TIMBER, { p: [x, base + h - 0.52, -0.09] });
    for (let i = 0; i < 4; i++) p.wood.box([w - 0.18, 0.035, 0.09], TIMBER, { p: [x, base + h - 0.43 + i * 0.095, -0.1], r: [0.6, 0, 0] });
    p.glass.box([w - 0.16, 0.44, 0.02], "#14100c", { p: [x, base + h - 0.29, -THICK] });
    return;
  }
  const tone = color ?? TIMBER;
  frame(tone, -0.07, 0.14);
  p.plaster.box([w + 0.18, 0.07, 0.2], CONCRETE, { p: [x, base - 0.035, 0.03] });
  p.plaster.box([w + 0.28, 0.08, 0.3], CONCRETE, { p: [x, base + h + 0.09, 0.08], r: [0.12, 0, 0] });
  const casements = Math.max(2, Math.round(w / 0.62));
  const each = (w - 0.16) / casements;
  for (let i = 0; i < casements; i++) {
    const left = x - (w - 0.16) / 2 + i * each;
    // The end casement stands a little open, hinged on its outer side.
    const ajar = i === casements - 1 ? 0.55 : 0;
    p.wood.group({ p: [left + each, 0, -0.1], r: [0, ajar, 0] }, () => {
      for (const sx of [-each + 0.035, -0.035]) p.wood.box([0.055, h - 0.18, 0.045], tone, { p: [sx, mid, 0] });
      for (const sy of [base + 0.11, mid + h * 0.12, base + h - 0.11]) p.wood.box([each - 0.02, 0.055, 0.045], tone, { p: [-each / 2, sy, 0] });
      p.wood.box([0.025, h - 0.2, 0.03], tone, { p: [-each / 2, mid, 0] });
      p.wood.box([each - 0.09, h - 0.24, 0.008], GLASS, { p: [-each / 2, mid, -0.012] });
    });
  }
  // Iron bars behind the casements, and the dark room behind them.
  for (let at = x - w / 2 + 0.16; at < x + w / 2 - 0.1; at += 0.14) p.glass.box([0.014, h - 0.14, 0.014], IRON, { p: [at, mid, -0.145] });
  p.glass.box([w, h, 0.02], "#0f1316", { p: [x, mid, -THICK - 0.02] });
}

/** Sheet rolled into real waves, from the eave line (z0, y0) up to (z1, y1). */
function corrugated(p: Parts, x0: number, x1: number, z0: number, y0: number, z1: number, y1: number, color: string, detail: boolean) {
  const n = detail ? Math.ceil((x1 - x0) / 0.0625) : 1;
  const triangles: number[][] = [];
  const at = (i: number, t: number) => {
    const x = x0 + ((x1 - x0) * i) / n;
    const wave = detail ? Math.sin((i * Math.PI) / 2) * 0.028 : 0;
    // Old sheets sag and the eave edge is never quite straight.
    const sag = detail ? Math.sin(x * 1.7) * 0.012 * (1 - t) : 0;
    return [x, y0 + (y1 - y0) * t + wave + sag, z0 + (z1 - z0) * t];
  };
  const flip = z0 < z1;
  for (let i = 0; i < n; i++) {
    const quad = [at(i, 0), at(i + 1, 0), at(i + 1, 1), at(i, 1)];
    const [a, b, c, d] = flip ? [quad[1], quad[0], quad[3], quad[2]] : quad;
    triangles.push([...a, ...b, ...c], [...a, ...c, ...d]);
  }
  p.sheet.mesh(triangles, color);
}

/** A gable roof with its ridge along x over a body `w` by `d`, resting on walls `top` high. */
function roof(p: Parts, w: number, d: number, top: number, rise: number, color: string, gableColor: string, detail: boolean) {
  const [over, verge] = [0.6, 0.45];
  const [hw, hd] = [w / 2 + verge, d / 2 + over];
  const low = top - (rise * over) / (d / 2);
  const ridge = top + rise;
  const slope = Math.atan2(rise, d / 2);
  const run = Math.hypot(hd, ridge - low);
  for (const s of [1, -1]) {
    corrugated(p, -hw, hw, s * hd, low + 0.1, s * 0.02, ridge + 0.1, color, detail);
    if (!detail) continue;
    // Rafters showing their ends under the eave, purlins across them, and the eave board.
    for (let x = -hw + 0.12; x <= hw - 0.1; x += (hw * 2 - 0.24) / Math.max(2, Math.round((hw * 2) / 0.85))) {
      p.wood.box([0.07, 0.11, run], TIMBER, { p: [x, (low + ridge) / 2 - 0.01, (s * hd) / 2], r: [s * slope, 0, 0] });
    }
    for (const t of [0.04, 0.5, 0.94]) p.wood.box([hw * 2, 0.06, 0.09], TIMBER, { p: [0, low + (ridge - low) * t + 0.05, s * hd * (1 - t)], r: [s * slope, 0, 0] });
    p.wood.box([hw * 2, 0.17, 0.035], "#4e3626", { p: [0, low - 0.01, s * (hd + 0.02)] });
    for (const x of [-hw, hw]) p.wood.box([0.04, 0.2, run + 0.04], "#4e3626", { p: [x, (low + ridge) / 2 + 0.03, (s * hd) / 2], r: [s * slope, 0, 0] });
    p.sheet.box([hw * 2, 0.025, 0.3], "#8b8f8e", { p: [0, ridge + 0.14, s * 0.11], r: [s * slope, 0, 0] });
  }
  // The gable ends, solid, filling up to the sheet.
  const shape = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, rise)]);
  for (const s of [-1, 1]) {
    p.plaster.add(new THREE.ExtrudeGeometry(shape, { depth: THICK, bevelEnabled: false }), gableColor, { p: [s > 0 ? w / 2 - THICK : -w / 2, top, 0], r: [0, Math.PI / 2, 0] });
    if (!detail) continue;
    for (let i = 0; i < 5; i++) p.wood.box([0.02, 0.05, 0.5 - i * 0.06], "#2a221b", { p: [s * (w / 2 + 0.005), top + rise * 0.3 + i * 0.08, 0] });
  }
}

/** Draws on one of the four faces: inside, +z points out and x runs along it. */
function side(p: Parts, turn: 0 | 1 | 2 | 3, w: number, d: number, draw: (length: number) => void) {
  const a = (turn * Math.PI) / 2;
  const out = turn % 2 ? w / 2 : d / 2;
  const at = { p: [Math.sin(a) * out, 0, Math.cos(a) * out] as [number, number, number], r: [0, a, 0] as [number, number, number] };
  const all = Object.values(p);
  const nest = (i: number): void => (i === all.length ? draw(turn % 2 ? d : w) : all[i].group(at, () => nest(i + 1)));
  nest(0);
}

function footing(p: Parts, w: number, d: number, color: string) {
  p.plaster.box([w + 0.16, 0.75, d + 0.16], color, { p: [0, -0.02, 0] });
  p.plaster.box([w + 0.24, 0.07, d + 0.24], "#b4ae9f", { p: [0, 0.38, 0] });
}

function steps(p: Parts, x: number, z: number, wide: number) {
  for (let i = 0; i < 3; i++) p.plaster.box([wide, 0.135 * (3 - i), 0.3], CONCRETE, { p: [x, (0.135 * (3 - i)) / 2, z + 0.15 + i * 0.3] });
}

/** The unplastered grey house south of the mosque: gable to the front. */
function abu(p: Parts, w: number, d: number, detail: boolean) {
  const cement = "#8d8c85";
  const [floor, top] = [0.41, 3.45];
  footing(p, w, d, "#6d6b63");
  side(p, 0, w, d, (length) => {
    wall(p, "plaster", length, floor, top, cement, [
      { x: -length * 0.2, y: 0.8, w: Math.min(2.1, length * 0.27), h: 1.35, fill: "window" },
      { x: length * 0.17, y: 0, w: 1.05, h: 2.45, fill: "door" },
      { x: -length * 0.28, y: 2.45, w: 0.28, h: 0.28, fill: "vent" },
      { x: -length * 0.13, y: 2.45, w: 0.28, h: 0.28, fill: "vent" },
    ], detail);
    if (detail) steps(p, length * 0.17, 0.02, 1.7);
  });
  for (const turn of [1, 2, 3] as const) {
    side(p, turn, w, d, (length) => wall(p, "plaster", length - THICK * 2, floor, top, cement, [{ x: -length * 0.18, y: 0.85, w: 1.2, h: 1.15, fill: "window" }, ...(length > 6 ? [{ x: length * 0.2, y: 0.85, w: 1.2, h: 1.15, fill: "window" as const }] : [])], detail));
  }
  const all = Object.values(p);
  const turned = (i: number): void => (i === all.length ? roof(p, d, w, top, 1.75, "#77605a", "#86857e", detail) : all[i].group({ r: [0, Math.PI / 2, 0] }, () => turned(i + 1)));
  turned(0);
}

/** White two-storey house with a peach floor band and an iron balcony. */
function peach(p: Parts, w: number, d: number, detail: boolean) {
  const white = "#eae6dc";
  const blue = "#60798a";
  const [floor, first, top] = [0.41, 3.35, 6.1];
  footing(p, w, d, "#b9827e");
  side(p, 0, w, d, (length) => {
    wall(p, "plaster", length, floor, first, white, [
      { x: -length * 0.2, y: 0.75, w: Math.min(2, length * 0.34), h: 1.4, fill: "window", color: blue },
      { x: length * 0.25, y: 0, w: 1.1, h: 2.55, fill: "door", color: blue },
    ], detail);
    wall(p, "plaster", length, first, top, white, [{ x: -length * 0.12, y: 0.6, w: Math.min(2.6, length * 0.5), h: 1.4, fill: "window", color: blue }, { x: length * 0.3, y: 0.05, w: 0.95, h: 2.3, fill: "door", color: blue }], detail);
    if (detail) steps(p, length * 0.25, 0.02, 1.6);
  });
  for (const turn of [1, 2, 3] as const) {
    side(p, turn, w, d, (length) => {
      for (const [a, b] of [[floor, first], [first, top]]) wall(p, "plaster", length - THICK * 2, a, b, white, [{ x: 0, y: 0.8, w: Math.min(1.5, length - 1.2), h: 1.2, fill: "window", color: blue }], detail);
    });
  }
  // Balcony slab all round, on brackets, with posts, rails and the diamonds between.
  p.plaster.box([w + 1.1, 0.24, d + 1.1], "#d49380", { p: [0, first, 0] });
  p.plaster.box([w + 0.5, 0.14, d + 0.5], "#c7826f", { p: [0, first - 0.18, 0] });
  p.plaster.box([w + 0.2, 0.22, d + 0.2], "#d49380", { p: [0, top - 0.02, 0] });
  if (detail) {
    for (const turn of [0, 1, 2, 3] as const) {
      side(p, turn, w + 1, d + 1, (length) => {
        for (const y of [first + 0.22, first + 1.05]) p.glass.box([length, 0.05, 0.05], IRON, { p: [0, y, -0.03] });
        const n = Math.max(2, Math.round(length / 0.4));
        for (let i = 0; i <= n; i++) {
          const x = -length / 2 + (i * length) / n;
          p.glass.box([0.028, 0.95, 0.028], IRON, { p: [x, first + 0.58, -0.03] });
          if (i < n) p.plaster.add(new THREE.OctahedronGeometry(0.14), "#aebfc9", { p: [x + length / n / 2, first + 0.62, -0.03], s: [0.7, 1.8, 0.14] });
        }
      });
    }
  }
  roof(p, w, d, top + 0.08, 1.15, "#7b4a3c", "#e3dfd4", detail);
}

/** The long stall row by the yard: boards, open counters under a deep sheet awning. */
function lapau(p: Parts, w: number, d: number, detail: boolean) {
  const paint = "#e2dfd3";
  const [floor, top] = [0.41, 3.05];
  footing(p, w, d, "#b5646a");
  const bays = Math.max(3, Math.round(w / 2.7));
  const bay = w / bays;
  side(p, 0, w, d, (length) => {
    const holes: Hole[] = Array.from({ length: bays }, (_, i) => {
      const x = -length / 2 + (i + 0.5) * bay;
      return i % 3 === 0 ? { x, y: 0, w: Math.min(1.5, bay - 0.6), h: 2.4, fill: "door", color: "#3f7a68" } : { x, y: 0.72, w: bay - 0.55, h: 1.4, fill: "stall", color: i % 2 ? "#4f8f7a" : "#8a5a3c" };
    });
    wall(p, "wood", length, floor, top, paint, holes, detail);
    // Awning: rafters off the wall, a beam on posts, sheet over all.
    corrugated(p, -length / 2 - 0.25, length / 2 + 0.25, 1.75, top - 0.38, 0, top + 0.12, "#8a5c48", detail);
    if (!detail) return;
    p.wood.box([length + 0.3, 0.12, 0.1], TIMBER, { p: [0, top - 0.43, 1.45] });
    for (let i = 0; i <= bays; i++) {
      const x = -length / 2 + i * bay;
      p.wood.box([0.1, top - 0.5, 0.1], TIMBER, { p: [x, (top - 0.5) / 2, 1.45] });
      p.plaster.box([0.24, 0.16, 0.24], CONCRETE, { p: [x, 0.08, 1.45] });
      p.wood.box([0.07, 0.09, 1.75], TIMBER, { p: [x, top - 0.15, 0.85], r: [0.28, 0, 0] });
    }
    p.plaster.box([length + 0.2, 0.3, 1.5], "#a49d90", { p: [0, 0.02, 0.78] });
    for (const x of [-length * 0.27, length * 0.22]) {
      p.wood.box([1.9, 0.07, 0.34], "#8a5a34", { p: [x, 0.62, 1.05] });
      for (const s of [-0.8, 0.8]) for (const z of [0.93, 1.17]) p.wood.box([0.07, 0.45, 0.07], TIMBER, { p: [x + s, 0.39, z] });
    }
  });
  for (const turn of [1, 2, 3] as const) {
    side(p, turn, w, d, (length) => wall(p, "wood", length - THICK * 2, floor, top, paint, turn === 2 ? [] : [{ x: 0, y: 0.8, w: 1.2, h: 1.1, fill: "window", color: "#3f7a68" }], detail));
  }
  roof(p, w, d, top, 1.55, "#86503e", paint, detail);
}

export function heroHouse(style: HeroStyle, w: number, d: number, detail: boolean): Record<Stuff, THREE.BufferGeometry> {
  const parts: Parts = { plaster: new Builder(), sheet: new Builder(), wood: new Builder(), glass: new Builder() };
  ({ abu, peach, lapau })[style](parts, w, d, detail);
  return Object.fromEntries(Object.entries(parts).map(([k, b]) => [k, b.build()])) as Record<Stuff, THREE.BufferGeometry>;
}
