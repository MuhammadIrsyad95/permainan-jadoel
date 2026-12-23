import { isSolid, OBSTACLES, PETAK_MAP, type Obstacle } from "./map";

export interface Point {
  x: number;
  z: number;
}

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

/** Pushes a circle of `radius` out of an obstacle. */
function pushOut(p: Point, radius: number, o: Obstacle) {
  if (o.shape === "circle") {
    const dx = p.x - o.x;
    const dz = p.z - o.z;
    const distance = Math.hypot(dx, dz);
    const min = o.r + radius;
    if (distance >= min) return;
    if (distance < 1e-6) p.x = o.x + min;
    else {
      p.x = o.x + (dx / distance) * min;
      p.z = o.z + (dz / distance) * min;
    }
    return;
  }
  const hw = o.w / 2;
  const hd = o.d / 2;
  const nx = clamp(p.x, o.x - hw, o.x + hw);
  const nz = clamp(p.z, o.z - hd, o.z + hd);
  const dx = p.x - nx;
  const dz = p.z - nz;
  const distance = Math.hypot(dx, dz);
  if (distance >= radius) return;
  if (distance > 1e-6) {
    p.x = nx + (dx / distance) * radius;
    p.z = nz + (dz / distance) * radius;
    return;
  }
  // Centre is inside the box: leave through the nearest side.
  const overX = hw + radius - Math.abs(p.x - o.x);
  const overZ = hd + radius - Math.abs(p.z - o.z);
  if (overX < overZ) p.x += p.x >= o.x ? overX : -overX;
  else p.z += p.z >= o.z ? overZ : -overZ;
}

/** Moves along `input` for `dt` seconds, sliding along whatever is in the way. */
export function stepMovement(from: Point, input: Point, speed: number, dt: number): Point {
  const p = { x: from.x, z: from.z };
  // Small sub-steps so nobody tunnels through a thin fence.
  const steps = Math.max(1, Math.ceil((speed * dt) / 0.1));
  const limit = PETAK_MAP.half - PETAK_MAP.playerRadius;
  for (let i = 0; i < steps; i++) {
    p.x = clamp(p.x + (input.x * speed * dt) / steps, -limit, limit);
    p.z = clamp(p.z + (input.z * speed * dt) / steps, -limit, limit);
    for (const obstacle of OBSTACLES) if (isSolid(obstacle)) pushOut(p, PETAK_MAP.playerRadius, obstacle);
  }
  return p;
}

function segmentHits(a: Point, b: Point, o: Obstacle): boolean {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  if (o.shape === "circle") {
    const lengthSq = dx * dx + dz * dz;
    const t = lengthSq ? clamp(((o.x - a.x) * dx + (o.z - a.z) * dz) / lengthSq, 0, 1) : 0;
    return Math.hypot(a.x + dx * t - o.x, a.z + dz * t - o.z) < o.r;
  }
  // Slab test against the box.
  let enter = 0;
  let exit = 1;
  for (const [start, delta, centre, half] of [
    [a.x, dx, o.x, o.w / 2],
    [a.z, dz, o.z, o.d / 2],
  ]) {
    if (Math.abs(delta) < 1e-9) {
      if (Math.abs(start - centre) > half) return false;
      continue;
    }
    const t1 = (centre - half - start) / delta;
    const t2 = (centre + half - start) / delta;
    enter = Math.max(enter, Math.min(t1, t2));
    exit = Math.min(exit, Math.max(t1, t2));
  }
  return enter <= exit;
}

/** Anything this tall blocks the view. */
const EYE_BLOCK_HEIGHT = 1.2;
/** Close enough to peer into a bush. */
const PEEK_DISTANCE = 2;

export function hasLineOfSight(a: Point, b: Point): boolean {
  const distance = Math.hypot(b.x - a.x, b.z - a.z);
  return !OBSTACLES.some(
    (o) =>
      o.height >= EYE_BLOCK_HEIGHT && !(o.kind === "bush" && distance <= PEEK_DISTANCE) && segmentHits(a, b, o),
  );
}
