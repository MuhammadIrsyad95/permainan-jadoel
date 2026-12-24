"use client";

import { useImperativeHandle, useRef, type Ref } from "react";
import * as THREE from "three";
import { ARENA, PHYSICS } from "@/config/arena";
import type { CharacterLook } from "@/config/character";
import type { ShooterSpec } from "@/config/marbles";
import { Kid, type Motion } from "@/game/characters/Kid";
import { aimHeading, controls } from "@/game/controls/controlState";
import { WALK_SPEED } from "@/game/controls/localInput";
import { AimGuide, emptyAim, type AimData } from "@/game/marble/AimGuide";
import { MarbleMesh, useContactShadow } from "@/game/marble/MarbleBody";
import type { PlayerIndex } from "@/game/marble/rules";
import { useGame } from "@/store/game";

const KID_SIDE_STEP = 0.42;

export interface TurnView {
  active: PlayerIndex;
  walking: boolean;
  /** Marbles the aim line can hit. */
  targets: { x: number; z: number }[];
  /** The shooter marble while it is rolling. */
  shooter: { x: number; z: number } | null;
  /** Every marble on the ground, for contact shadows. */
  marbles: { x: number; z: number; radius: number }[];
}

export interface TurnActorsHandle {
  update: (delta: number, view: TurnView) => void;
}

const spotPosition = (angle: number, radius: number): [number, number] => [
  Math.sin(angle) * radius,
  Math.cos(angle) * radius,
];
/** Shortest signed difference between two angles. */
export const angleDelta = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/**
 * Players, the held marble, the aim line and marble shadows. Driven by the
 * owning scene each frame so it never reads physics bodies on its own.
 */
export function TurnActors({
  ref,
  looks,
  specs,
  heights = [1, 1],
}: {
  ref: Ref<TurnActorsHandle>;
  looks: [CharacterLook, CharacterLook | null];
  specs: [ShooterSpec, ShooterSpec];
  heights?: [number, number];
}) {
  const kid0 = useRef<THREE.Group>(null);
  const kid1 = useRef<THREE.Group>(null);
  const motion0 = useRef<Motion>("idle");
  const motion1 = useRef<Motion>("idle");
  const hand0 = useRef<THREE.Group>(null);
  const hand1 = useRef<THREE.Group>(null);
  const aim = useRef<AimData>(emptyAim());
  const shadowTexture = useContactShadow();
  const shadows = useRef<THREE.InstancedMesh>(null);
  const dummy = useRef(new THREE.Object3D());
  const ringRef = useRef<THREE.Mesh>(null);

  useImperativeHandle(ref, () => ({
    update(delta, view) {
      const { match, phase } = useGame.getState();
      const { active, walking } = view;
      const spec = specs[active];
      const spot = { angle: controls.standAngle, radius: controls.standRadius };
      const kids = [kid0, kid1];
      const motions = [motion0, motion1];
      const hands = [hand0, hand1];

      for (const i of [0, 1] as const) {
        const kid = kids[i].current;
        if (!kid) continue;
        const isActive = i === active;
        // The waiting player steps aside, out of the camera's way.
        const goal = isActive ? spot : { angle: spot.angle + (i === 1 ? 1.5 : -1.5), radius: 5.4 };
        const [gx, gz] = spotPosition(goal.angle, goal.radius);
        let motion: Motion;
        if (isActive) {
          // Crouch beside the marble, not on top of it, so the camera can see the shot.
          const facing = spot.angle + Math.PI;
          kid.position.set(gx + Math.cos(facing) * KID_SIDE_STEP, 0, gz - Math.sin(facing) * KID_SIDE_STEP);
          motion = walking ? "walk" : "crouch";
        } else {
          const distance = Math.hypot(gx - kid.position.x, gz - kid.position.z);
          const step = Math.min(distance, WALK_SPEED * delta);
          if (distance > 0.01) {
            kid.position.x += ((gx - kid.position.x) / distance) * step;
            kid.position.z += ((gz - kid.position.z) / distance) * step;
          }
          motion = distance > 0.08 ? "walk" : "idle";
        }
        if (phase === "over") {
          const best = Math.max(...match.players.map((p) => p.score));
          motion = match.players[i]?.score === best ? "cheer" : "idle";
        }
        motions[i].current = motion;

        let heading = Math.atan2(-kid.position.x, -kid.position.z);
        if (isActive && phase === "aim") heading = aimHeading();
        if (isActive && walking) {
          heading = kid.userData.walkHeading ?? heading;
          const dx = gx - (kid.userData.lastX ?? gx);
          const dz = gz - (kid.userData.lastZ ?? gz);
          if (Math.hypot(dx, dz) > 0.001) kid.userData.walkHeading = Math.atan2(dx, dz);
        }
        kid.userData.lastX = gx;
        kid.userData.lastZ = gz;
        kid.rotation.y += angleDelta(kid.rotation.y, heading) * Math.min(1, delta * 14);
      }

      // Marble held ready in front of the active player, plus the aim line.
      const ready = phase === "aim" && match.turn === active;
      const heading = aimHeading();
      const [sx, sz] = spotPosition(spot.angle, spot.radius);
      const ox = sx + Math.sin(heading) * ARENA.handReach;
      const oz = sz + Math.cos(heading) * ARENA.handReach;
      for (const i of [0, 1] as const) {
        const hand = hands[i].current;
        if (!hand) continue;
        hand.visible = ready && i === active;
        hand.position.set(ox, specs[i].radius, oz);
      }
      const power = controls.power;
      const speed = PHYSICS.minShotSpeed + power * (spec.maxSpeed - PHYSICS.minShotSpeed);
      const charged = controls.charging || controls.dragging || power > 0;
      aim.current = {
        visible: ready && !walking,
        x: ox,
        z: oz,
        heading,
        radius: spec.radius,
        length: charged ? (speed * speed) / (2 * controls.deceleration) : 2.2,
        targets: ready ? view.targets : [],
      };

      // A pulsing ring marks the shooter marble so it is easy to find.
      const ring = ringRef.current;
      if (ring) {
        ring.visible = ready || Boolean(view.shooter);
        ring.position.set(view.shooter?.x ?? ox, 0.03, view.shooter?.z ?? oz);
        ring.scale.setScalar(spec.radius * (1.5 + Math.sin(performance.now() / 220) * 0.12));
      }

      const mesh = shadows.current;
      if (mesh) {
        let count = 0;
        const place = (x: number, z: number, radius: number) => {
          dummy.current.position.set(x + radius * 0.25, 0.022, z + radius * 0.15);
          dummy.current.rotation.set(-Math.PI / 2, 0, 0);
          dummy.current.scale.setScalar(radius * 3);
          dummy.current.updateMatrix();
          mesh.setMatrixAt(count++, dummy.current.matrix);
        };
        for (const marble of view.marbles) place(marble.x, marble.z, marble.radius);
        if (ready) place(ox, oz, spec.radius);
        mesh.count = count;
        mesh.instanceMatrix.needsUpdate = true;
      }
    },
  }));

  return (
    <group>
      {[0, 1].map((i) => (
        <group key={i} ref={i === 0 ? hand0 : hand1} visible={false}>
          <MarbleMesh look={specs[i].look} radius={specs[i].radius} />
        </group>
      ))}

      <group ref={kid0} position={[0, 0, 4.3]} scale={heights[0]}>
        <Kid look={looks[0]} motion={motion0} />
      </group>
      {looks[1] && (
        <group ref={kid1} position={[4.8, 0, -2.7]} scale={heights[1]}>
          <Kid look={looks[1]} motion={motion1} />
        </group>
      )}

      <instancedMesh ref={shadows} args={[undefined, undefined, 16]} frustumCulled={false}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={shadowTexture} transparent depthWrite={false} />
      </instancedMesh>
      <mesh ref={ringRef} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[0.85, 1.05, 28]} />
        <meshBasicMaterial color="#fff176" transparent opacity={0.85} depthWrite={false} />
      </mesh>
      <AimGuide data={aim} />
    </group>
  );
}
