/**
 * The champions' brain. It imagines shots with the real physics, picks one, then
 * flicks it with an imperfect hand. Its output is the same aim a player produces,
 * so it can do nothing a player could not.
 */
import { ARENA, PHYSICS } from "../../config/arena";
import type { AiProfile } from "../../config/opponents";
import type { ShooterSpec } from "../../config/marbles";
import { distanceToEdge, type Stage } from "../../config/stages";
import type { MatchState, TargetMarble } from "../../game/marble/rules";
import type { AimInput } from "../protocol";
import { clampAim, quantizeAim, shotFromAim } from "../shot";
import { ShotSimulation } from "./simulation";

interface Candidate {
  aim: AimInput;
  /** Cheap geometric guess, to try the promising shots first. */
  hope: number;
}

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const gauss = (random: () => number) => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());

/** The aim that sends the shooter marble from where one stands through a point. */
function aimAt(standAngle: number, radius: number, x: number, z: number): { offset: number; distance: number } {
  const sx = Math.sin(standAngle) * radius;
  const sz = Math.cos(standAngle) * radius;
  const heading = Math.atan2(x - sx, z - sz);
  return {
    offset: wrap(heading - (standAngle + Math.PI)),
    distance: Math.max(0.1, Math.hypot(x - sx, z - sz) - ARENA.handReach),
  };
}

const powerFor = (distance: number, stage: Stage, shooter: ShooterSpec) => {
  const speed = Math.sqrt(2 * stage.deceleration * distance) * 1.08;
  return Math.max(0.08, Math.min(1, (speed - PHYSICS.minShotSpeed) / (shooter.maxSpeed - PHYSICS.minShotSpeed)));
};

function candidates(
  targets: TargetMarble[],
  stage: Stage,
  shooter: ShooterSpec,
  profile: AiProfile,
  standing: number,
  random: () => number,
): Candidate[] {
  const direct: Candidate[] = [];
  const nearStand = stage.standMin + 0.15;
  const reach = shooter.radius + PHYSICS.targetRadius;

  for (const t of targets) {
    const edge = distanceToEdge(stage.shape, t.x, t.z);
    // Stand opposite the nearest exit, or as far round as this player bothers to walk.
    const ideal = Math.atan2(-edge.x, -edge.z);
    const walk = Math.max(-profile.roam, Math.min(profile.roam, wrap(ideal - standing)));
    for (const [turn, cut] of [[0, 0], [0, 0.6], [0, -0.6], [0.35, 0], [-0.35, 0]]) {
      const angle = standing + walk + turn * Math.min(1, profile.roam);
      // The "ghost marble" point that pushes the target towards its exit; a cut shifts it sideways.
      const gx = t.x - edge.x * reach + edge.z * reach * cut;
      const gz = t.z - edge.z * reach - edge.x * reach * cut;
      const { offset, distance } = aimAt(angle, nearStand, gx, gz);
      const heading = angle + Math.PI + offset;
      const align = Math.sin(heading) * edge.x + Math.cos(heading) * edge.z;
      const blockers = targets.filter((o) => {
        if (o === t) return false;
        const rx = o.x - Math.sin(angle) * nearStand;
        const rz = o.z - Math.cos(angle) * nearStand;
        const along = rx * Math.sin(heading) + rz * Math.cos(heading);
        const side = Math.abs(rx * Math.cos(heading) - rz * Math.sin(heading));
        return along > 0 && along < distance - 0.2 && side < reach;
      }).length;
      const hope = t.points * 0.8 + align * 2 - edge.distance - distance * 0.15 - blockers * 1.5 - Math.abs(cut);
      for (const extra of [1.2, 2.6]) {
        const power = powerFor(distance + edge.distance + extra, stage, shooter);
        direct.push({ aim: { angle, radius: nearStand, offset, power }, hope: hope - extra * 0.1 });
      }
    }
  }
  direct.sort((a, b) => b.hope - a.hope);

  const exploring = Math.round(profile.candidates * profile.bank);
  const wide: Candidate[] = [];
  for (let i = 0; i < exploring; i++) {
    const t = targets[Math.floor(random() * targets.length)];
    const angle = standing + (random() - 0.5) * 2 * profile.roam;
    const radius = stage.standMin + random() * 1.2;
    const { offset } = aimAt(angle, radius, t.x + (random() - 0.5) * 2.4, t.z + (random() - 0.5) * 2.4);
    wide.push({ aim: { angle, radius, offset, power: 0.35 + random() * 0.65 }, hope: 0 });
  }
  return [...direct.slice(0, profile.candidates - wide.length), ...wide];
}

/** How good the table looks after a shot, from the shooter's point of view. */
function judge(match: MatchState, stage: Stage, simulation: ShotSimulation, profile: AiProfile): number {
  const outcome = simulation.outcome();
  const knocked = new Set(outcome.knockedIds);
  const gained = match.targets.filter((t) => knocked.has(t.id)).reduce((sum, t) => sum + t.points, 0);
  const left = simulation.restingTargets(match.targets).filter((t) => !knocked.has(t.id));
  const again = gained > 0 && !outcome.shooterStayedInside && left.length > 0;

  let score = gained * 10;
  if (again) score += 8;
  if (match.goal !== undefined && match.players[match.turn].score + gained >= match.goal) score += 100;
  if (match.insidePenalty && outcome.shooterStayedInside) score -= 9;

  if (again) {
    // Keep the turn going: prefer leaving marbles that are still easy to reach.
    score += profile.strategy * left.reduce((best, t) => Math.max(best, 2 - distanceToEdge(stage.shape, t.x, t.z).distance), 0);
  } else {
    // Handing over: leave nothing near the line, above all not the golden one.
    for (const t of left) {
      const near = Math.max(0, 1.3 - distanceToEdge(stage.shape, t.x, t.z).distance);
      score -= profile.strategy * near * t.points * (match.mode === "versus" ? 2.2 : 0.3);
    }
  }
  // Break ties towards moving something closer to the line.
  for (const t of left) score += 0.05 * t.points / (1 + Math.max(0, distanceToEdge(stage.shape, t.x, t.z).distance));
  return score;
}

export interface AiContext {
  match: MatchState;
  stage: Stage;
  shooter: ShooterSpec;
  profile: AiProfile;
  /** Where the character stands now. */
  standing: number;
  random: () => number;
}

/**
 * Thinks in small slices: yields after every imagined shot so the game keeps
 * drawing. The result does not depend on how the slices are timed.
 */
export function* planShot({ match, stage, shooter, profile, standing, random }: AiContext): Generator<void, AimInput, void> {
  const trial = (aim: AimInput) => {
    const clean = quantizeAim(clampAim(aim, stage));
    const simulation = new ShotSimulation(match.targets, shooter, shotFromAim(clean, stage), stage);
    simulation.run();
    const score = judge(match, stage, simulation, profile);
    simulation.dispose();
    return score;
  };
  const shaken = (aim: AimInput, scale: number): AimInput => ({
    ...aim,
    offset: aim.offset + gauss(random) * profile.aimError * scale,
    power: aim.power + gauss(random) * profile.powerError * scale,
  });

  const ranked: { aim: AimInput; score: number }[] = [];
  for (const { aim } of candidates(match.targets, stage, shooter, profile, standing, random)) {
    ranked.push({ aim, score: trial(aim) });
    yield;
  }
  ranked.sort((a, b) => b.score - a.score);

  let best = ranked[0].aim;
  if (profile.caution > 0) {
    let value = -Infinity;
    for (const option of ranked.slice(0, 4)) {
      let total = option.score;
      for (let i = 0; i < profile.caution; i++) {
        total += trial(shaken(option.aim, 1));
        yield;
      }
      if (total > value) {
        value = total;
        best = option.aim;
      }
    }
  }

  const careless = random() < profile.lapse ? 4 : 1;
  return quantizeAim(clampAim(shaken(best, careless), stage));
}

/** Plans without pausing, for the server and tests. */
export function planShotNow(context: AiContext): AimInput {
  const thinking = planShot(context);
  let step = thinking.next();
  while (!step.done) step = thinking.next();
  return step.value;
}
