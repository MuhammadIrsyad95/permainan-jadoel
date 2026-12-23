import type { TargetMarble, ShotCommand } from "./rules";

export interface BotConfig {
  standRadius: number;
  handReach: number;
  maxSpeed: number;
  minSpeed: number;
  deceleration: number;
  /** Aim noise in radians. */
  jitter: number;
}

export interface BotPlan {
  /** Where the bot stands, as an angle around the circle. */
  standAngle: number;
  shot: ShotCommand;
}

/** Pick a marble and line up so that hitting it pushes it away from the centre. */
export function planBotShot(targets: TargetMarble[], config: BotConfig, random: () => number = Math.random): BotPlan {
  const dist = (t: TargetMarble) => Math.hypot(t.x, t.z);
  // Outer marbles need the least push to leave the circle; a little randomness varies the choice.
  const target = [...targets].sort((a, b) => dist(b) + random() * 0.6 - (dist(a) + random() * 0.6))[0];

  const standAngle =
    dist(target) < 0.2 ? random() * Math.PI * 2 : Math.atan2(-target.x, -target.z) + (random() - 0.5) * 0.3;

  const originRadius = config.standRadius - config.handReach;
  const originX = Math.sin(standAngle) * originRadius;
  const originZ = Math.cos(standAngle) * originRadius;
  const heading = Math.atan2(target.x - originX, target.z - originZ) + (random() - 0.5) * 2 * config.jitter;

  const travel = Math.hypot(target.x - originX, target.z - originZ) + 3.5 + random() * 2;
  const speed = Math.sqrt(2 * config.deceleration * travel);
  const power = Math.min(1, Math.max(0.2, (speed - config.minSpeed) / (config.maxSpeed - config.minSpeed)));

  return { standAngle, shot: { originX, originZ, heading, power } };
}
