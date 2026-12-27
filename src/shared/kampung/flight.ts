/**
 * The tiger's strength: the super jump, gliding and coming down again. Pure, so it can be tested.
 * Heights are absolute, so that hills and valleys can be crossed on one flight.
 */
import { land as ground, deckY, groundY } from "./terrain";
import { resolve, surfaceAt, type Wall } from "./world";

export const FLIGHT = {
  /** Seconds of Space that still count as an ordinary hop, and to reach full strength. */
  tap: 0.18,
  charge: 0.75,
  hop: 5.2,
  leapLow: 19,
  leapHigh: 31,
  /** Gravity: the old hop, then rising and falling after a leap. */
  hopG: 14,
  riseG: 22,
  fallG: 28,
  terminal: 46,
  glide: { fast: 34, cruise: 26, slow: 14, sinkFast: 10, sink: 4, sinkSlow: 2 },
  /** Falling faster than this makes a hard landing. */
  hard: 17,
  ceiling: 75,
  dash: { speed: 44, time: 0.2, after: 25, cooldown: 0.7, perFlight: 2 },
  /** The plunge of a ground smash. */
  slam: 42,
  wall: { climb: 12, along: 12, longest: 1.7 },
} as const;

export interface Flyer {
  x: number;
  z: number;
  y: number;
  vy: number;
  speed: number;
  heading: number;
  airborne: boolean;
  /** Left the ground on tiger strength rather than an ordinary hop or a step off a ledge. */
  power: boolean;
  gliding: boolean;
  /** -1..1, how hard the body is banked into a turn. */
  roll: number;
  /** Seconds of an air dash still to run. */
  dash?: number;
  /** Coming down to strike the ground. */
  slam?: boolean;
}

export interface Stick {
  /** -1..1: right and forward, as the camera sees it. */
  side: number;
  ahead: number;
  glide: boolean;
  /** Where the camera looks. */
  yaw: number;
  /** Above 1 while the tiger is awake. */
  boost?: number;
}

const damp = (from: number, to: number, rate: number, dt: number) => to + (from - to) * Math.exp(-rate * dt);
const turnTo = (from: number, to: number, rate: number, dt: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * (1 - Math.exp(-rate * dt));

/** Off the ground. `held` is how long Space was down. */
export function leap(f: Flyer, held: number, boost = 1): Flyer {
  if (held < FLIGHT.tap) return { ...f, airborne: true, power: false, gliding: false, vy: FLIGHT.hop };
  const k = Math.min(1, (held - FLIGHT.tap) / FLIGHT.charge);
  // A running leap is thrown forward as well as up.
  // Speed already gathered in a super sprint is never lost on the way up.
  return { ...f, airborne: true, power: true, gliding: false, vy: (FLIGHT.leapLow + (FLIGHT.leapHigh - FLIGHT.leapLow) * k) * boost, speed: f.speed > 0.5 ? Math.max(f.speed, Math.min(18, f.speed + 4 + 4 * k)) : f.speed };
}

/** A burst through the air, towards where the camera looks or the stick points; looking down aims it down. */
export function dash(f: Flyer, stick: Stick, pitch: number): Flyer {
  const heading = stick.yaw - Math.atan2(stick.side, Math.hypot(stick.side, stick.ahead) > 0.15 ? stick.ahead : 1);
  return { ...f, airborne: true, power: true, gliding: false, slam: false, dash: FLIGHT.dash.time, heading, vy: Math.max(-20, Math.min(7, (0.24 - pitch) * 30)) };
}

/** Up a wall, or along it. */
export function cling(f: Flyer, wall: Wall, climb: boolean, dt: number): Flyer {
  const n = { ...f, gliding: false, power: true, airborne: true };
  if (climb) {
    n.heading = Math.atan2(-wall.nx, -wall.nz);
    n.speed = 0;
    n.vy = FLIGHT.wall.climb;
    n.roll = 0;
  } else {
    const way = Math.sin(f.heading) * -wall.nz + Math.cos(f.heading) * wall.nx >= 0 ? 1 : -1;
    const [tx, tz] = [-wall.nz * way, wall.nx * way];
    n.heading = Math.atan2(tx, tz);
    n.speed = damp(f.speed, Math.max(FLIGHT.wall.along, Math.min(f.speed, 20)), 6, dt);
    n.vy = damp(f.vy, -1.5, 2.5, dt);
    // Leaning away from the wall, whichever side it is on.
    n.roll = (tx * wall.nz - tz * wall.nx > 0 ? -1 : 1) * 0.8;
    [n.x, n.z] = resolve(n.x + tx * n.speed * dt, n.z + tz * n.speed * dt, 0.35, n.y);
  }
  n.y += n.vy * dt;
  return n;
}

/** Off a wall: the way the camera looks if that leads away from it, else straight out. */
export function kickOff(f: Flyer, wall: Wall, yaw: number): Flyer {
  const [cx, cz] = [Math.sin(yaw), Math.cos(yaw)];
  const away = cx * wall.nx + cz * wall.nz > 0.15;
  return { ...f, airborne: true, power: true, gliding: false, heading: away ? yaw : Math.atan2(wall.nx + cx * 0.3, wall.nz + cz * 0.3), speed: 15, vy: 17, roll: 0 };
}

/** One step in the air. `landed` is the speed of the fall when the feet touch, else null. */
export function fly(f: Flyer, stick: Stick, dt: number): { flyer: Flyer; landed: number | null } {
  const n = { ...f };
  const push = Math.min(1, Math.hypot(stick.side, stick.ahead));
  // The wish of the stick as a compass heading.
  const wish = stick.yaw - Math.atan2(stick.side, stick.ahead);
  // The wings open near the top of a leap, not on the way off the ground.
  const boost = stick.boost ?? 1;
  const dashing = (n.dash ?? 0) > 0;
  const open = !dashing && !n.slam && stick.glide && n.vy < 4 && n.y - groundY(n.x, n.z) > 2.5;
  if (open && !n.gliding) n.speed = Math.max(n.speed + 6, 14);
  n.gliding = open;

  if (dashing) {
    n.dash = Math.max(0, n.dash! - dt);
    // Some of the burst is kept when it ends.
    n.speed = n.dash > 0 ? FLIGHT.dash.speed * boost : FLIGHT.dash.after * boost;
  } else if (n.slam) {
    n.vy = n.vy < 3 ? -FLIGHT.slam : n.vy - FLIGHT.fallG * dt;
    n.speed = damp(n.speed, 0, 5, dt);
  } else if (n.gliding) {
    const G = FLIGHT.glide;
    const dive = stick.ahead > 0.3;
    const flare = stick.ahead < -0.3;
    n.speed = damp(n.speed, (dive ? G.fast : flare ? G.slow : G.cruise) * boost, 1.6, dt);
    n.vy = damp(n.vy, -(dive ? G.sinkFast : flare ? G.sinkSlow : G.sink), 4, dt);
    const before = n.heading;
    n.heading = turnTo(n.heading, stick.yaw - stick.side * 1.1, 2.4, dt);
    n.roll = damp(n.roll, Math.max(-1, Math.min(1, -Math.atan2(Math.sin(n.heading - before), Math.cos(n.heading - before)) / dt / 1.6)), 6, dt);
  } else {
    n.vy = Math.max(-FLIGHT.terminal, n.vy - (n.power ? (n.vy > 0 ? FLIGHT.riseG : FLIGHT.fallG) : FLIGHT.hopG) * dt);
    if (push > 0.15) {
      n.heading = turnTo(n.heading, wish, n.power ? 3 : 10, dt);
      n.speed = damp(n.speed, Math.max(n.speed, 7 * push), 2, dt);
    } else n.speed = damp(n.speed, 0, n.power ? 0.25 : 1.5, dt);
    n.roll = damp(n.roll, 0, 6, dt);
  }

  // Short steps, so that nothing thin is flown through.
  const way = [Math.sin(n.heading), Math.cos(n.heading)] as const;
  const steps = Math.max(1, Math.ceil((n.speed * dt) / 0.3));
  let travelled = 0;
  for (let i = 0; i < steps; i++) {
    const [x, z] = resolve(n.x + (way[0] * n.speed * dt) / steps, n.z + (way[1] * n.speed * dt) / steps, 0.35, n.y);
    // A cliff face or a high bank stops the body; it does not lift it to the top.
    if (surfaceAt(x, z, n.y) - n.y > 1.2) break;
    travelled += Math.hypot(x - n.x, z - n.z);
    [n.x, n.z] = [x, z];
  }
  if (travelled < n.speed * dt * 0.3) n.speed *= 0.7;

  n.y += n.vy * dt;
  n.y = Math.min(n.y, groundY(n.x, n.z) + FLIGHT.ceiling);
  const floor = surfaceAt(n.x, n.z, Math.max(n.y, f.y));
  if (n.y > floor || n.vy > 0) return { flyer: n, landed: null };
  const impact = -n.vy;
  return { flyer: { ...n, y: floor, vy: 0, airborne: false, power: false, gliding: false, roll: 0, dash: 0, slam: false }, landed: impact };
}

/** Somewhere a landing cannot be walked away from: the floor of the gorge. */
export const stranded = (x: number, z: number, y: number) => deckY(x, z) === null && ground(x, z).y < -10 && y < -8;
