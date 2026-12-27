/**
 * Buildings modelled one by one from what Street View shows (January 2024 and
 * May 2022, looked at only; nothing of it is stored or shipped). Which mapped
 * footprint each one is was matched from the camera's position and heading, so
 * sizes come from OpenStreetMap; heights and details are estimates.
 */
import type { Rect } from "../../config/guguak";

export type Style = "biru" | "abu" | "peach" | "lapau" | "seng";
export interface Observed {
  style: Style;
  /** Which way the face with the door looks, in compass degrees. */
  front: number;
  height: number;
  roof: string;
  /** Height of the roof above the walls. */
  rise: number;
  /** Walls of the lapau rows differ in colour. */
  wall?: string;
  /** Modelled in full, with real openings and roof frame (game/kampung/hero.ts). */
  hero?: "abu" | "peach" | "lapau";
}

/** By index into the mapped buildings. */
export const OBSERVED: Readonly<Record<number, Observed>> = {
  451: { style: "biru", front: 270, height: 6.4, roof: "#8a4a3a", rise: 1.9 },
  146: { style: "abu", hero: "abu", front: 90, height: 3.3, roof: "#5d4a42", rise: 1.7 },
  335: { style: "peach", hero: "peach", front: 0, height: 5.8, roof: "#7b4636", rise: 1 },
  360: { style: "lapau", hero: "lapau", front: 215, height: 2.8, roof: "#8b5440", rise: 1.7, wall: "#e6e4dc" },
  314: { style: "lapau", front: 90, height: 2.8, roof: "#7d4a38", rise: 1.9, wall: "#8fbdb4" },
  357: { style: "lapau", front: 90, height: 2.7, roof: "#93604a", rise: 1.3, wall: "#7fae7f" },
  453: { style: "lapau", front: 90, height: 2.7, roof: "#805040", rise: 1.4, wall: "#e6e4dc" },
  485: { style: "seng", front: 270, height: 5.4, roof: "#5f4438", rise: 1.6 },
};

/** A footprint turned so that its +z looks as near a compass heading as its sides allow. */
export function facingCompass([x, z, w, d, turn]: Rect, heading: number): Rect {
  const h = (heading * Math.PI) / 180;
  const [wx, wz] = [Math.sin(h), -Math.cos(h)];
  let best = 0;
  let most = -2;
  for (let k = 0; k < 4; k++) {
    const t = turn + (k * Math.PI) / 2;
    const dot = Math.sin(t) * wx + Math.cos(t) * wz;
    if (dot > most) [best, most] = [k, dot];
  }
  return [x, z, best % 2 ? d : w, best % 2 ? w : d, turn + (best * Math.PI) / 2];
}
