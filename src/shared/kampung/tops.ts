/** How high each solid thing stands, so that what walks and flies can pass over it or land on it. */
import type { Rect } from "../../config/guguak";
import { OBSERVED } from "./observed";
import { chance, FENCES, HOMES, HOUSES, LAPAU, MINARET, MOSQUE, SCHOOL, SPOTS, type House } from "./places";
import { BUILDINGS, LANDMARKS } from "../../config/guguak";
import { groundY } from "./terrain";
import { FEATURES } from "../../config/features";

/** The measures of an ordinary house, used both to draw it and to stand on it. */
export function homeShape({ rect, building, main, form, porch, eaves }: House) {
  const [, , w, d] = rect;
  const [bx, bz] = BUILDINGS[building];
  const look = (salt: number) => chance(bx, bz, salt);
  if (FEATURES.ancient) {
    // Every house is a low timber one on posts under steep thatch.
    const rise = Math.min(2.8, 0.9 + Math.min(w, d) * (0.24 + look(15) * 0.1));
    return { boards: true, lifted: false, raised: 1, height: 2.1 + look(14) * 0.5 - (main ? 0 : 0.2), rise };
  }
  const boards = form === "stilt" || (form !== "two" && look(11) < 0.34);
  // Old board houses stand up on a masonry base, with steps to the door.
  const lifted = boards && form !== "stilt" && !porch;
  const raised = form === "stilt" ? 1 : lifted ? 0.7 : 0;
  const height = (form === "two" ? 5.4 + look(14) * 0.5 : form === "stilt" ? 2.6 + look(14) * 0.3 : 2.85 + look(14) * 0.6) - (main ? 0 : 0.3);
  // Old roofs are steep; new ones lie flatter.
  const [front, right, back, left] = eaves;
  const rise = Math.min(2.6, 0.55 + Math.min(w + right + left, d + front + back) * (boards ? 0.24 + look(15) * 0.08 : 0.13 + look(15) * 0.09));
  return { boards, lifted, raised, height, rise };
}

interface Top {
  /** Metres above the ground at the middle of the footprint: the eaves, and how much further the ridge is. */
  eave: number;
  rise: number;
}
/** Anything not listed is a low fence or painted wall. */
const LOW: Top = { eave: 1.15, rise: 0 };

let tops: Map<Rect, Top> | null = null;
function all() {
  if (tops) return tops;
  tops = new Map();
  HOMES.forEach((home, i) => {
    const seen = FEATURES.ancient ? undefined : OBSERVED[home.building];
    const shape = homeShape(home);
    tops!.set(HOUSES[i], seen ? { eave: seen.height, rise: seen.rise } : { eave: shape.raised + shape.height, rise: shape.rise });
  });
  const flat = (rect: Rect, height: number) => tops!.set(rect, { eave: height, rise: 0 });
  for (const rect of SCHOOL) flat(rect, 5);
  flat(MOSQUE, 13);
  flat(MINARET, 28);
  flat(LAPAU, 4.4);
  flat(LANDMARKS.toko, 5.2);
  flat(SPOTS.walinagari, 8.6);
  flat(SPOTS.tabek, 11.5);
  flat(SPOTS.mushala, 6.6);
  flat(SPOTS.surau, 8.8);
  flat(SPOTS.posyandu, 4.6);
  // Around 1100 the public places are thatched halls and huts (game/kampung/ancient).
  if (FEATURES.ancient) {
    const old = (rect: Rect, eave: number, rise: number) => tops!.set(rect, { eave, rise });
    for (const rect of SCHOOL) old(rect, 3.2, 2.4);
    old(MOSQUE, 4.2, 4.2);
    old(MINARET, 6.3, 1.4);
    old(LAPAU, 2.85, 1.6);
    old(LANDMARKS.toko, 2.85, 1.8);
    old(SPOTS.walinagari, 3.8, 3.2);
    old(SPOTS.tabek, 4, 4);
    old(SPOTS.mushala, 3.2, 2.4);
    old(SPOTS.surau, 3.6, 3);
    old(SPOTS.posyandu, 3, 1.8);
  }
  for (const rect of FENCES) tops.set(rect, LOW);
  return tops;
}

const bases = new Map<Rect, number>();
/** The height, above sea of the mosque yard, of the roof over a point of a footprint. */
export function topAt(rect: Rect, x: number, z: number) {
  let base = bases.get(rect);
  if (base === undefined) bases.set(rect, (base = groundY(rect[0], rect[1])));
  const { eave, rise } = all().get(rect) ?? LOW;
  if (!rise) return base + eave;
  // A roof falls away to both sides of the ridge, which runs the long way.
  const [cx, cz, w, d, turn] = rect;
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  const across = w >= d ? (x - cx) * s + (z - cz) * c : (x - cx) * c - (z - cz) * s;
  return base + eave + rise * Math.max(0, 1 - Math.abs(across) / (Math.min(w, d) / 2));
}
