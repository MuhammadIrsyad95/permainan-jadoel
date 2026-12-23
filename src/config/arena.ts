/** World dimensions, in scene units. The marble circle is centred on the origin. */
export const ARENA = {
  /** Radius of the drawn marble circle. */
  circleRadius: 3,
  /** The player may stand anywhere inside this ring around the circle. */
  standMin: 3.7,
  standMax: 6,
  /** Invisible wall that keeps marbles in the playground. */
  wallRadius: 8.5,
  /** Distance between the player's feet and their shooter marble. */
  handReach: 0.6,
  /** How far the aim may turn away from the circle centre (radians). */
  maxAimOffset: 1.25,
} as const;

export const WALL_SEGMENTS = 24;

/** Solid rocks outside the circle. */
export const ROCKS: readonly { x: number; z: number; r: number }[] = [
  { x: -6.6, z: -3.4, r: 0.36 },
  { x: 6.9, z: -1.8, r: 0.28 },
  { x: 5.2, z: 5.3, r: 0.42 },
  { x: -4.9, z: 5.9, r: 0.3 },
  { x: -1.4, z: -7.3, r: 0.33 },
];

export const PHYSICS = {
  gravity: -20,
  timeStep: 1 / 120,
  /** Constant rolling resistance of the dirt ground (units / s²). */
  rollingDeceleration: 3.4,
  targetRadius: 0.17,
  minShotSpeed: 3,
  /** A turn is over once every marble is slower than this. */
  restSpeed: 0.08,
  maxRollSeconds: 10,
} as const;
