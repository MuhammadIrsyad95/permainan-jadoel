/**
 * Playing fields. Everything that changes how marbles move lives here, so the
 * browser, the AI and the server simulate exactly the same ground.
 */
import type { TargetMarble } from "../game/marble/rules";

export type StageId = "halaman" | "guci" | "sikumbang" | "rambuti" | "tanahlapang" | "lapau";

export type Shape = { kind: "circle"; radius: number } | { kind: "polygon"; points: readonly (readonly [number, number])[] };

/** Solid things. `rock`, `jar`, `can` and `root` are round; `log` is a box. */
export type Obstacle =
  | { kind: "rock" | "jar" | "can" | "root"; x: number; z: number; r: number }
  | { kind: "log"; x: number; z: number; halfX: number; halfZ: number; angle: number };

/** A patch with its own rolling resistance. */
export interface Zone {
  kind: "sand" | "cement";
  x: number;
  z: number;
  r: number;
  deceleration: number;
}

export interface Stage {
  id: StageId;
  name: string;
  shape: Shape;
  /** The player may stand anywhere in this ring. */
  standMin: number;
  standMax: number;
  deceleration: number;
  /** Constant pull on rolling marbles (uneven ground). */
  slope: { x: number; z: number };
  obstacles: readonly Obstacle[];
  zones: readonly Zone[];
}

const ROCKS: readonly Obstacle[] = [
  { kind: "rock", x: -6.6, z: -3.4, r: 0.36 },
  { kind: "rock", x: 6.9, z: -1.8, r: 0.28 },
  { kind: "rock", x: 5.2, z: 5.3, r: 0.42 },
  { kind: "rock", x: -4.9, z: 5.9, r: 0.3 },
  { kind: "rock", x: -1.4, z: -7.3, r: 0.33 },
];

const FLAT = { x: 0, z: 0 };

/** An equilateral triangle, pointing towards -z. */
const triangle = (r: number) =>
  [0, 1, 2].map((i) => {
    const a = Math.PI + (i * Math.PI * 2) / 3;
    return [Math.round(Math.sin(a) * r * 1000) / 1000, Math.round(Math.cos(a) * r * 1000) / 1000] as const;
  });

export const STAGES: Record<StageId, Stage> = {
  halaman: {
    id: "halaman",
    name: "Halaman Kampung",
    shape: { kind: "circle", radius: 3 },
    standMin: 3.7,
    standMax: 6,
    deceleration: 3.4,
    slope: FLAT,
    obstacles: ROCKS,
    zones: [],
  },
  guci: {
    id: "guci",
    name: "Guci",
    shape: { kind: "circle", radius: 2.8 },
    standMin: 3.5,
    standMax: 6,
    deceleration: 3.2,
    slope: FLAT,
    obstacles: [
      { kind: "jar", x: -6.9, z: -1.2, r: 0.62 },
      { kind: "jar", x: 6.6, z: 2.4, r: 0.55 },
      { kind: "jar", x: 1.6, z: -7, r: 0.7 },
    ],
    zones: [],
  },
  sikumbang: {
    id: "sikumbang",
    name: "Sikumbang",
    shape: { kind: "circle", radius: 2.9 },
    standMin: 3.6,
    standMax: 6,
    deceleration: 3.8,
    slope: FLAT,
    obstacles: [
      // Tree roots across the circle: go around them or bounce off them.
      { kind: "log", x: -1.45, z: 0.5, halfX: 0.75, halfZ: 0.09, angle: 0.7 },
      { kind: "log", x: 1.35, z: -0.9, halfX: 0.65, halfZ: 0.09, angle: -0.45 },
      ...ROCKS,
    ],
    zones: [],
  },
  rambuti: {
    id: "rambuti",
    name: "Rambuti",
    shape: { kind: "polygon", points: triangle(3.3) },
    standMin: 4,
    standMax: 6.2,
    deceleration: 3.4,
    slope: { x: 0.9, z: 0.35 },
    obstacles: [
      { kind: "root", x: -0.8, z: 0.45, r: 0.16 },
      { kind: "root", x: 0.75, z: 0.55, r: 0.14 },
      { kind: "root", x: 0.1, z: -1.05, r: 0.18 },
    ],
    zones: [],
  },
  tanahlapang: {
    id: "tanahlapang",
    name: "Tanah Lapang",
    shape: { kind: "circle", radius: 3.6 },
    standMin: 4.4,
    standMax: 6.3,
    deceleration: 3.6,
    slope: { x: -0.35, z: 0 },
    obstacles: [],
    zones: [
      { kind: "sand", x: -1.9, z: 1.3, r: 0.95, deceleration: 8.5 },
      { kind: "sand", x: 2.1, z: 0.2, r: 0.85, deceleration: 8.5 },
      { kind: "sand", x: 0.1, z: -2.3, r: 0.9, deceleration: 8.5 },
    ],
  },
  lapau: {
    id: "lapau",
    name: "Lapau Omde",
    shape: { kind: "circle", radius: 3.2 },
    standMin: 3.9,
    standMax: 6,
    deceleration: 3.6,
    slope: { x: 0, z: 0.7 },
    obstacles: [
      // Tin cans and a bench leg left in the circle.
      { kind: "can", x: -1.05, z: -0.6, r: 0.24 },
      { kind: "can", x: 1.15, z: 0.35, r: 0.24 },
      { kind: "log", x: 0.15, z: 1.45, halfX: 0.55, halfZ: 0.1, angle: 0.12 },
    ],
    zones: [
      { kind: "cement", x: 1.9, z: -1.4, r: 1.05, deceleration: 1.6 },
      { kind: "sand", x: -1.8, z: 1, r: 0.8, deceleration: 8 },
    ],
  },
};

export const insideShape = (shape: Shape, x: number, z: number): boolean => {
  if (shape.kind === "circle") return Math.sqrt(x * x + z * z) <= shape.radius;
  let inside = false;
  const { points } = shape;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [xi, zi] = points[i];
    const [xj, zj] = points[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
};

/** How far a point is from leaving the shape; 0 or less once outside. */
export function distanceToEdge(shape: Shape, x: number, z: number): { distance: number; x: number; z: number } {
  if (shape.kind === "circle") {
    const r = Math.hypot(x, z);
    return { distance: shape.radius - r, x: r ? x / r : 0, z: r ? z / r : 1 };
  }
  let best = { distance: Infinity, x: 0, z: 1 };
  const { points } = shape;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [ax, az] = points[j];
    const [bx, bz] = points[i];
    const ex = bx - ax;
    const ez = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez)));
    const dx = ax + ex * t - x;
    const dz = az + ez * t - z;
    const distance = Math.hypot(dx, dz);
    if (distance < best.distance) best = { distance, x: distance ? dx / distance : 0, z: distance ? dz / distance : 1 };
  }
  return insideShape(shape, x, z) ? best : { ...best, distance: -best.distance };
}

/** [x, z, points] */
type Spot = readonly [number, number, number];

const LAYOUTS: Record<Exclude<StageId, "halaman">, readonly Spot[]> = {
  guci: [
    [0, 0, 3], [0, 1.85, 1], [1.75, 0.65, 1], [1.2, -1.5, 1], [-1.2, -1.5, 1], [-1.75, 0.65, 1],
  ],
  sikumbang: [
    [0, 0, 3], [0.45, 1.3, 1], [-0.4, -1.35, 1], [1.8, 0.55, 1], [-2, -0.5, 1], [-0.75, 1.9, 1], [0.7, -2, 1], [2.05, -0.15, 1],
  ],
  rambuti: [
    [0, 0, 3], [0, 0.75, 1], [-0.65, -0.35, 1], [0.65, -0.35, 1], [-1.45, 0.85, 1], [1.45, 0.85, 1], [0, -1.8, 1], [-0.7, 1.05, 1], [0.7, 1.05, 1],
  ],
  tanahlapang: [
    [0, 0, 5], [0.9, 0.9, 1], [-0.9, 0.9, 1], [0.9, -0.9, 1], [-0.9, -0.9, 1], [0, 2.1, 1], [-2.3, -0.7, 1], [2.3, -0.9, 1], [1.5, 2, 1],
  ],
  lapau: [
    [0, 0, 5], [0, -1.55, 3], [0.55, 0.6, 1], [-0.55, 0.6, 1], [1.95, 0.9, 1], [-2.05, -0.35, 1], [0.9, -0.75, 1], [-0.2, 2.35, 1], [-1.2, -1.9, 1], [1.95, -1.3, 1],
  ],
};

/** One golden marble (3 points) in the middle, the rest on two loose rings. */
function ringLayout(random: () => number): TargetMarble[] {
  const targets: TargetMarble[] = [{ id: 0, x: 0, z: 0, points: 3 }];
  const spin = random() * Math.PI * 2;
  const ring = (count: number, radius: number, offset: number) => {
    for (let i = 0; i < count; i++) {
      const angle = spin + offset + (i / count) * Math.PI * 2;
      targets.push({
        id: targets.length,
        x: Math.sin(angle) * radius + (random() - 0.5) * 0.16,
        z: Math.cos(angle) * radius + (random() - 0.5) * 0.16,
        points: 1,
      });
    }
  };
  ring(5, 0.75, 0);
  ring(4, 1.55, Math.PI / 4);
  return targets;
}

export function stageTargets(id: StageId, random: () => number): TargetMarble[] {
  if (id === "halaman") return ringLayout(random);
  return LAYOUTS[id].map(([x, z, points], index) => ({
    id: index,
    x: x + (index ? (random() - 0.5) * 0.14 : 0),
    z: z + (index ? (random() - 0.5) * 0.14 : 0),
    points,
  }));
}
