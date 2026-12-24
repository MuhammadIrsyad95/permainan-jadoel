/** A friend's throw: aim at the pile with a child's unsteady hand. Same rules as everyone. */
import { PAROK } from "../../config/parok";
import { heldCards, type Card } from "./cards";
import type { Throw } from "./physics";

export function botThrow(cards: readonly Card[], random: () => number, side: 1 | -1 = 1): Throw {
  const held = heldCards(cards);
  const targets = cards.filter((c) => held.has(c.id));
  // Seen from the line being thrown from.
  const x = (side * targets.reduce((sum, c) => sum + c.x, 0)) / (targets.length || 1);
  const z = (side * targets.reduce((sum, c) => sum + c.z, 0)) / (targets.length || 1);
  const wobble = () => random() + random() - 1;
  return {
    // From the right hand, leaning a little left against the drift.
    aim: Math.atan2(x - PAROK.release.x, PAROK.throwDistance - z) - PAROK.curve / 2 + wobble() * 0.1,
    power: 0.72 + wobble() * 0.25,
  };
}
