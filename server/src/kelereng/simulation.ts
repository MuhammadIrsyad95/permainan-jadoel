/**
 * Authoritative marble physics. The colliders and constants mirror the ones the
 * browser uses for offline play (Arena.tsx / MarbleBody.tsx).
 */
import RAPIER from "@dimforge/rapier3d-compat";
import { ARENA, PHYSICS, ROCKS, WALL_SEGMENTS } from "../../../src/config/arena";
import type { ShooterSpec } from "../../../src/config/marbles";
import type { ShotCommand, ShotOutcome, TargetMarble } from "../../../src/game/marble/rules";
import { applyRollingResistance } from "../../../src/shared/rolling";

export const initPhysics = () => RAPIER.init();

export interface StepEvents {
  /** Marble-on-marble hits, each 0..1. */
  clacks: number[];
  knocked: number;
}

interface Ball {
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

  constructor(targets: TargetMarble[], shooter: ShooterSpec, shot: ShotCommand) {
    this.world = new RAPIER.World({ x: 0, y: PHYSICS.gravity, z: 0 });
    this.world.timestep = PHYSICS.timeStep;
    this.buildArena();

    for (const t of targets) {
      this.targets.set(t.id, this.addBall(t.x, PHYSICS.targetRadius + 0.001, t.z, PHYSICS.targetRadius, 2.5));
    }

    const speed = PHYSICS.minShotSpeed + shot.power * (shooter.maxSpeed - PHYSICS.minShotSpeed);
    const vx = Math.sin(shot.heading) * speed;
    const vz = Math.cos(shot.heading) * speed;
    this.shooter = this.addBall(shot.originX, shooter.radius + 0.01, shot.originZ, shooter.radius, shooter.density);
    this.shooter.body.setLinvel({ x: vx, y: 0, z: vz }, true);
    // Start already rolling instead of skidding.
    this.shooter.body.setAngvel({ x: vz / shooter.radius, y: 0, z: -vx / shooter.radius }, true);
  }

  private buildArena() {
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
          .setTranslation(Math.sin(a) * r, 1.5, Math.cos(a) * r)
          .setRotation({ x: 0, y: Math.sin(a / 2), z: 0, w: Math.cos(a / 2) })
          .setRestitution(0.4),
      );
    }
    for (const rock of ROCKS) {
      this.world.createCollider(
        RAPIER.ColliderDesc.cylinder(0.3, rock.r * 0.9).setTranslation(rock.x, 0.3, rock.z).setRestitution(0.55),
      );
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

  /** Advances one fixed physics step. */
  step(): StepEvents {
    const result: StepEvents = { clacks: [], knocked: 0 };
    if (this.done) return result;

    for (const ball of this.balls()) {
      applyRollingResistance(ball.body, ball.radius, PHYSICS.rollingDeceleration, PHYSICS.timeStep);
    }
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
      if (!this.knocked.has(id) && Math.hypot(p.x, p.z) > ARENA.circleRadius) {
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

  outcome(): ShotOutcome {
    const p = this.shooter.body.translation();
    return { knockedIds: [...this.knocked], shooterStayedInside: Math.hypot(p.x, p.z) < ARENA.circleRadius };
  }

  dispose() {
    this.world.free();
    this.events.free();
  }
}
