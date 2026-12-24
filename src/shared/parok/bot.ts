/** A friend's throw: aim at the pile with a child's unsteady hand. Same rules as everyone. */
import { PAROK } from "../../config/parok";
import { heldCards, type Card } from "./cards";
import { LINE, type Origin } from "./match";
import type { Throw } from "./physics";

export function botThrow(cards: readonly Card[], random: () => number, origin: Origin = LINE): Throw {
  const held = heldCards(cards);
  const targets = cards.filter((c) => held.has(c.id));
  const x = targets.reduce((sum, c) => sum + c.x, 0) / (targets.length || 1);
  const z = targets.reduce((sum, c) => sum + c.z, 0) / (targets.length || 1);
  // The pile as seen from where this throw starts.
  const [dx, dz] = [x - origin.x, z - origin.z];
  const right = dx * Math.cos(origin.turn) - dz * Math.sin(origin.turn);
  const ahead = -(dx * Math.sin(origin.turn) + dz * Math.cos(origin.turn));
  const wobble = () => random() + random() - 1;
  // Enough to reach the pile and still be moving.
  const speed = Math.sqrt(14 + 9 * Math.hypot(dx, dz));
  return {
    // Leaning a little left against the drift.
    aim: Math.atan2(right, ahead) - PAROK.curve / 2 + wobble() * 0.1,
    power: Math.max(0, Math.min(1, (speed - 3.5) / 6.5 + wobble() * 0.2)),
  };
}
