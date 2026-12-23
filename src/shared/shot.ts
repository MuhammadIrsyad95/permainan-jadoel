import { ARENA } from "../config/arena";
import type { ShotCommand } from "../game/marble/rules";
import type { AimInput } from "./protocol";

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

/** Forces an aim into what the rules allow, whatever a client sent. */
export function clampAim(aim: AimInput): AimInput {
  return {
    angle: Math.atan2(Math.sin(aim.angle), Math.cos(aim.angle)),
    radius: clamp(aim.radius, ARENA.standMin, ARENA.standMax),
    offset: clamp(aim.offset, -ARENA.maxAimOffset, ARENA.maxAimOffset),
    power: clamp(aim.power, 0, 1),
  };
}

/** The shooter marble starts one arm's length in front of where the player stands. */
export function shotFromAim(aim: AimInput): ShotCommand {
  const { angle, radius, offset, power } = clampAim(aim);
  const heading = angle + Math.PI + offset;
  return {
    originX: Math.sin(angle) * radius + Math.sin(heading) * ARENA.handReach,
    originZ: Math.cos(angle) * radius + Math.cos(heading) * ARENA.handReach,
    heading,
    power,
  };
}
