/** Rolling resistance shared by the offline game and the server simulation. */

interface Vector {
  x: number;
  y: number;
  z: number;
}

export interface RollingBody {
  isSleeping(): boolean;
  translation(): Vector;
  linvel(): Vector;
  setLinvel(velocity: Vector, wakeUp: boolean): void;
  setAngvel(velocity: Vector, wakeUp: boolean): void;
}

/** Real marbles slow down on dirt; ideal spheres never do. Call once per physics step. */
export function applyRollingResistance(body: RollingBody, radius: number, deceleration: number, dt: number) {
  if (body.isSleeping()) return;
  if (body.translation().y > radius + 0.05) return;
  const v = body.linvel();
  // sqrt rather than hypot: hypot may differ between JavaScript engines, and replays must not.
  const speed = Math.sqrt(v.x * v.x + v.z * v.z);
  if (speed < 0.001) return;
  const k = speed < 0.06 ? 0 : Math.max(0, speed - deceleration * dt) / speed;
  body.setLinvel({ x: v.x * k, y: v.y, z: v.z * k }, true);
  body.setAngvel({ x: (v.z * k) / radius, y: 0, z: (-v.x * k) / radius }, true);
}
