/**
 * The one marble physics simulation: offline play, the AI, the online server and
 * Hall of Fame validation all run this file, so every shot obeys the same rules.
 */
import RAPIER from "@dimforge/rapier3d-compat";
import { ARENA, PHYSICS, WALL_SEGMENTS } from "../../config/arena";
import type { ShooterSpec } from "../../config/marbles";
import { insideShape, STAGES, type Stage } from "../../config/stages";
import type { ShotCommand, ShotOutcome, TargetMarble } from "../../game/marble/rules";
import { applyRollingResistance } from "../rolling";
import { quantize } from "../shot";

let ready: Promise<void> | null = null;
export const initPhysics = () => (ready ??= RAPIER.init());

export interface StepEvents {
  /** Marble-on-marble hits, each 0..1. */
  clacks: number[];
  knocked: number;
}

export interface Ball {
  body: RAPIER.RigidBody;
  radius: number;
}

export class ShotSimulation {
  readonly targets = new Map<number, Ball>();
  readonly shooter: Ball;
  done = false;
  private world: RAPIER.World;
  private events = new RAPIER.EventQueue(true);
  private colliderBalls = new Map<number, Ball>();
  private knocked = new Set<number>();
  private time = 0;
  private still = 0;

  constructor(
    targets: TargetMarble[],
    shooter: ShooterSpec,
    shot: ShotCommand,
    private stage: Stage = STAGES.halaman,
  ) {
    this.world = new RAPIER.World({ x: 0, y: PHYSICS.gravity, z: 0 });
    this.world.timestep = PHYSICS.timeStep;
    this.buildArena();

    for (const t of targets) {
      this.targets.set(t.id, this.addBall(t.x, PHYSICS.targetRadius + 0.001, t.z, PHYSICS.targetRadius, 2.5));
    }

    const speed = PHYSICS.minShotSpeed + shot.power * (shooter.maxSpeed - PHYSICS.minShotSpeed);
    const vx = quantize(Math.sin(shot.heading) * speed);
    const vz = quantize(Math.cos(shot.heading) * speed);
    this.shooter = this.addBall(
      quantize(shot.originX),
      shooter.radius + 0.01,
      quantize(shot.originZ),
      shooter.radius,
      shooter.density,
    );
    this.shooter.body.setLinvel({ x: vx, y: 0, z: vz }, true);
    // Start already rolling instead of skidding.
    this.shooter.body.setAngvel({ x: vz / shooter.radius, y: 0, z: -vx / shooter.radius }, true);
  }

  private buildArena() {
    // Dirt barely bounces, whatever lands on it.
    const ground = RAPIER.ColliderDesc.cuboid(30, 0.5, 30)
      .setTranslation(0, -0.5, 0)
      .setFriction(0.7)
      .setRestitution(0.15)
      .setRestitutionCombineRule(RAPIER.CoefficientCombineRule.Min);
    this.world.createCollider(ground);

    const segment = (Math.PI * 2 * ARENA.wallRadius) / WALL_SEGMENTS;
    for (let i = 0; i < WALL_SEGMENTS; i++) {
      const a = (i / WALL_SEGMENTS) * Math.PI * 2;
      const r = ARENA.wallRadius + 0.15;
      this.world.createCollider(
        RAPIER.ColliderDesc.cuboid(segment / 2 + 0.05, 1.5, 0.15)
          .setTranslation(quantize(Math.sin(a) * r), 1.5, quantize(Math.cos(a) * r))
          .setRotation({ x: 0, y: quantize(Math.sin(a / 2)), z: 0, w: quantize(Math.cos(a / 2)) })
          .setRestitution(0.4),
      );
    }
    for (const item of this.stage.obstacles) {
      const desc =
        item.kind === "log"
          ? RAPIER.ColliderDesc.cuboid(item.halfX, 0.2, item.halfZ).setRotation({
              x: 0,
              y: quantize(Math.sin(item.angle / 2)),
              z: 0,
              w: quantize(Math.cos(item.angle / 2)),
            })
          : RAPIER.ColliderDesc.cylinder(0.3, item.r * 0.9);
      this.world.createCollider(desc.setTranslation(item.x, item.kind === "log" ? 0.2 : 0.3, item.z).setRestitution(0.55));
    }
  }

  private addBall(x: number, y: number, z: number, radius: number, density: number): Ball {
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(x, y, z)
        .setLinearDamping(0.15)
        .setAngularDamping(0.3)
        .setCcdEnabled(true),
    );
    // Glass is slippery: more friction makes a spinning shooter climb over what it hits.
    const collider = this.world.createCollider(
      RAPIER.ColliderDesc.ball(radius)
        .setDensity(density)
        .setRestitution(0.9)
        .setFriction(0.04)
        .setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
      body,
    );
    const ball = { body, radius };
    this.colliderBalls.set(collider.handle, ball);
    return ball;
  }

  private *balls() {
    yield this.shooter;
    yield* this.targets.values();
  }

  /** Rolling resistance and the lie of the ground, which may differ by patch. */
  private ground(ball: Ball) {
    const { x, z } = ball.body.translation();
    const zone = this.stage.zones.find((p) => Math.hypot(x - p.x, z - p.z) < p.r);
    applyRollingResistance(ball.body, ball.radius, zone?.deceleration ?? this.stage.deceleration, PHYSICS.timeStep);

    const { slope } = this.stage;
    if ((!slope.x && !slope.z) || ball.body.isSleeping()) return;
    const v = ball.body.linvel();
    // Marbles at rest stay put; only rolling ones drift downhill.
    if (Math.hypot(v.x, v.z) < 0.25) return;
    ball.body.setLinvel({ x: v.x + slope.x * PHYSICS.timeStep, y: v.y, z: v.z + slope.z * PHYSICS.timeStep }, true);
  }

  /** Advances one fixed physics step. */
  step(): StepEvents {
    const result: StepEvents = { clacks: [], knocked: 0 };
    if (this.done) return result;

    for (const ball of this.balls()) this.ground(ball);
    this.world.step(this.events);
    this.time += PHYSICS.timeStep;

    this.events.drainCollisionEvents((a, b, started) => {
      const first = this.colliderBalls.get(a);
      const second = this.colliderBalls.get(b);
      if (!started || !first || !second) return;
      const u = first.body.linvel();
      const v = second.body.linvel();
      result.clacks.push(Math.min(1, Math.hypot(u.x - v.x, u.z - v.z) / 8));
    });

    for (const [id, ball] of this.targets) {
      const p = ball.body.translation();
      if (!this.knocked.has(id) && !insideShape(this.stage.shape, p.x, p.z)) {
        this.knocked.add(id);
        result.knocked++;
      }
    }

    let fastest = 0;
    for (const ball of this.balls()) {
      const v = ball.body.linvel();
      fastest = Math.max(fastest, Math.hypot(v.x, v.y, v.z));
    }
    this.still = fastest < PHYSICS.restSpeed ? this.still + PHYSICS.timeStep : 0;
    this.done = (this.time > 0.5 && this.still > 0.35) || this.time > PHYSICS.maxRollSeconds;
    return result;
  }

  /** Runs to the end without rendering. */
  run(): ShotOutcome {
    while (!this.done) this.step();
    return this.outcome();
  }

  outcome(): ShotOutcome {
    const p = this.shooter.body.translation();
    return { knockedIds: [...this.knocked], shooterStayedInside: insideShape(this.stage.shape, p.x, p.z) };
  }

  /** The marbles where they are now, so the next shot starts from there. */
  restingTargets(targets: TargetMarble[]): TargetMarble[] {
    return targets.map((target) => {
      const p = this.targets.get(target.id)?.body.translation();
      return p ? { ...target, x: p.x, z: p.z } : target;
    });
  }

  dispose() {
    this.world.free();
    this.events.free();
  }
}
