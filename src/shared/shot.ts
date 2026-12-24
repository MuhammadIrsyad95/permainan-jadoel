import { ARENA } from "../config/arena";
import { STAGES, type Stage } from "../config/stages";
import type { ShotCommand } from "../game/marble/rules";
import type { AimInput } from "./protocol";

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

/** Forces an aim into what the rules allow, whatever a client sent. */
export function clampAim(aim: AimInput, stage: Stage = STAGES.halaman): AimInput {
  return {
    angle: Math.atan2(Math.sin(aim.angle), Math.cos(aim.angle)),
    radius: clamp(aim.radius, stage.standMin, stage.standMax),
    offset: clamp(aim.offset, -ARENA.maxAimOffset, ARENA.maxAimOffset),
    power: clamp(aim.power, 0, 1),
  };
}

/** The shooter marble starts one arm's length in front of where the player stands. */
/** Fixed precision, so a replayed shot is identical in every JavaScript engine. */
export const quantize = (value: number) => Math.round(value * 1e4) / 1e4;

export const quantizeAim = ({ angle, radius, offset, power }: AimInput): AimInput => ({
  angle: quantize(angle),
  radius: quantize(radius),
  offset: quantize(offset),
  power: quantize(power),
});

export function shotFromAim(aim: AimInput, stage?: Stage): ShotCommand {
  const { angle, radius, offset, power } = clampAim(aim, stage);
  const heading = angle + Math.PI + offset;
  return {
    originX: Math.sin(angle) * radius + Math.sin(heading) * ARENA.handReach,
    originZ: Math.cos(angle) * radius + Math.cos(heading) * ARENA.handReach,
    heading,
    power,
  };
}
