/**
 * The Petak Umpet village. One description drives both the 3D scene and the
 * collision / line-of-sight checks, so what you see is what hides you.
 */

export type ObstacleKind = "house" | "warung" | "ronda" | "crates" | "hay" | "tree" | "fence" | "cart" | "well" | "bush";

interface Base {
  kind: ObstacleKind;
  x: number;
  z: number;
  height: number;
}
export type Obstacle = Base & ({ shape: "box"; w: number; d: number } | { shape: "circle"; r: number });

export const PETAK_MAP = {
  /** Players stay within ±half. */
  half: 18,
  playerRadius: 0.35,
  /** The "benteng" pole: hiders touch it to be safe. */
  baseRadius: 1.25,
} as const;

const box = (kind: ObstacleKind, x: number, z: number, w: number, d: number, height: number): Obstacle => ({
  kind, shape: "box", x, z, w, d, height,
});
const circle = (kind: ObstacleKind, x: number, z: number, r: number, height: number): Obstacle => ({
  kind, shape: "circle", x, z, r, height,
});

export const OBSTACLES: readonly Obstacle[] = [
  box("house", -11, -11, 6, 4.5, 3.4),
  box("house", 11.5, -10.5, 5, 5, 3.4),
  box("house", -11.5, 10, 4.5, 6, 3.4),
  box("warung", 10.5, 11, 4.5, 3, 2.8),
  box("ronda", 0.5, -13, 3, 2.4, 2.6),
  box("fence", -5, -5.5, 5, 0.35, 1.3),
  box("fence", 6.5, 4.5, 0.35, 5, 1.3),
  box("fence", -7, 3.5, 4, 0.35, 1.3),
  box("fence", 4, -7, 0.35, 4, 1.3),
  box("crates", 14.5, 0.5, 2, 2, 1.5),
  box("crates", -3.5, 12.5, 2.4, 1.4, 1.5),
  box("cart", -14.5, -2, 1.4, 2.6, 1.4),
  circle("well", 3, 9, 1.1, 1.3),
  circle("hay", 9, -2.5, 1.1, 1.6),
  circle("hay", -9.5, -3, 1, 1.6),
  circle("hay", 1.5, 15, 1.2, 1.6),
  circle("tree", -4, -15.5, 0.55, 5),
  circle("tree", 16, -15, 0.55, 5),
  circle("tree", -16, 3.5, 0.55, 5),
  circle("tree", 16, 8, 0.55, 5),
  circle("tree", -5, 7.5, 0.55, 5),
  circle("tree", 7.5, -15.5, 0.55, 5),
  circle("tree", -15.5, 15.5, 0.55, 5),
  // Bushes can be walked into.
  circle("bush", 6, 14.5, 1.2, 1.3),
  circle("bush", -15, -15, 1.3, 1.3),
  circle("bush", 14.5, 15, 1.3, 1.3),
  circle("bush", 13.5, -4.5, 1.1, 1.3),
  circle("bush", -8.5, 16, 1.1, 1.3),
  circle("bush", -12.5, -6.5, 1, 1.3),
];

/** Bushes hide you but do not stop you. */
export const isSolid = (obstacle: Obstacle) => obstacle.kind !== "bush";
