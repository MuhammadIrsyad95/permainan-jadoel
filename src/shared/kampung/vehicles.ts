/** What can be ridden, and how each handles. Pure, so it can be tested. */
export type VehicleKind = "sepeda" | "motor" | "matic" | "mobil";
/** The ones with engines, each parked somewhere of its own. */
export type Motored = Exclude<VehicleKind, "sepeda">;
export const MOTORED: readonly Motored[] = ["motor", "matic", "mobil"];

export interface Vehicle {
  name: string;
  /** Metres a second. */
  top: number;
  back: number;
  /** How quickly it gathers speed, brakes and rolls to a stop (m/s²). */
  pull: number;
  brake: number;
  drag: number;
  /** Radians a second at a comfortable speed. */
  steer: number;
  /** Half width for collisions, and how far the nose and tail sit from the middle. */
  radius: number;
  reach: number;
  /** Extra camera distance. */
  boom: number;
}

export const VEHICLES: Record<VehicleKind, Vehicle> = {
  sepeda: { name: "sepeda", top: 9.5, back: 0, pull: 5, brake: 10, drag: 2.5, steer: 2.6, radius: 0.5, reach: 0, boom: 1 },
  matic: { name: "matic", top: 12.5, back: 2, pull: 7.5, brake: 13, drag: 3.4, steer: 2.6, radius: 0.45, reach: 0.45, boom: 1.4 },
  motor: { name: "motor", top: 14, back: 2, pull: 6.5, brake: 14, drag: 3, steer: 2.3, radius: 0.5, reach: 0.5, boom: 1.6 },
  mobil: { name: "mobil", top: 13, back: 3.5, pull: 4.5, brake: 13, drag: 2.5, steer: 1.7, radius: 0.85, reach: 1.05, boom: 3.2 },
};

/**
 * One step of driving: `gas` is -1..1 (negative brakes, then reverses) and
 * `turn` -1..1 (positive to the right). Returns the new speed and heading.
 */
export function drive(v: Vehicle, speed: number, heading: number, gas: number, turn: number, delta: number) {
  let next = speed;
  if (gas > 0.1) next = speed < 0 ? Math.min(0, speed + v.brake * delta) : Math.min(v.top * gas, speed + v.pull * delta);
  else if (gas < -0.1) next = speed > 0 ? Math.max(0, speed - v.brake * delta) : Math.max(-v.back, speed - v.pull * 0.6 * delta);
  // Letting go rolls to a stop.
  if (Math.abs(gas) <= 0.1 || (gas > 0.1 && speed > v.top * gas)) next = speed - Math.sign(speed) * Math.min(Math.abs(speed), v.drag * delta);
  // No turning on the spot, and a wider arc at full speed.
  const grip = Math.min(1, Math.abs(next) / 3.5) * (1 - 0.35 * Math.min(1, Math.abs(next) / v.top));
  return { speed: next, heading: heading - turn * v.steer * grip * Math.sign(next) * delta };
}
