/** World dimensions shared by every field, in scene units. Fields are centred on the origin; see stages.ts. */
export const ARENA = {
  /** Invisible wall that keeps marbles in the playground. */
  wallRadius: 8.5,
  /** Distance between the player's feet and their shooter marble. */
  handReach: 0.6,
  /** How far the aim may turn away from the circle centre (radians). */
  maxAimOffset: 1.25,
} as const;

export const WALL_SEGMENTS = 24;

export const PHYSICS = {
  gravity: -20,
  timeStep: 1 / 120,
  targetRadius: 0.17,
  minShotSpeed: 3,
  /** A turn is over once every marble is slower than this. */
  restSpeed: 0.08,
  maxRollSeconds: 10,
} as const;
