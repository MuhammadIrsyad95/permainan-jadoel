/** Turns a drag-and-release pull, in screen pixels, into a throw. */
import { PAROK } from "../../config/parok";
import type { Throw } from "./physics";

/** How much the camera's slant squashes distance along the ground. */
const DEPTH = 0.55;

/**
 * `dx`, `dy` run from where the finger went down to where it is now (y grows
 * downwards). The kolok goes the opposite way. Null means no throw: the pull is
 * too short, or not backwards.
 */
export function pullShot(dx: number, dy: number, maxPull: number): Throw | null {
  const length = Math.hypot(dx, dy);
  const least = maxPull * 0.12;
  if (length < least || dy <= 0) return null;
  const aim = Math.atan2(-dx * DEPTH, dy);
  return {
    aim: Math.max(-PAROK.maxAim, Math.min(PAROK.maxAim, aim)),
    power: Math.min(1, (length - least) / (maxPull - least)),
  };
}
