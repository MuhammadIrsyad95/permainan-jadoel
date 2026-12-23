"use client";

import { useFrame } from "@react-three/fiber";
import { useRef, type RefObject } from "react";
import * as THREE from "three";
import { PHYSICS } from "@/config/arena";

export interface AimData {
  visible: boolean;
  x: number;
  z: number;
  heading: number;
  radius: number;
  /** Predicted roll distance. */
  length: number;
  /** Positions of the marbles that can be hit. */
  targets: { x: number; z: number }[];
}

export const emptyAim = (): AimData => ({ visible: false, x: 0, z: 0, heading: 0, radius: 0.2, length: 0, targets: [] });

const DOTS = 26;
const SPACING = 0.24;
const MAX_LENGTH = 6;

/** Dotted line along the shot, stopping at the first marble that would be hit. */
export function AimGuide({ data }: { data: RefObject<AimData> }) {
  const group = useRef<THREE.Group>(null);
  const dots = useRef<THREE.InstancedMesh>(null);
  const ghost = useRef<THREE.Mesh>(null);
  const deflect = useRef<THREE.Group>(null);
  const dummy = useRef(new THREE.Object3D());

  useFrame((state) => {
    const aim = data.current;
    if (!group.current || !dots.current || !ghost.current || !deflect.current) return;
    group.current.visible = aim.visible;
    if (!aim.visible) return;

    const dx = Math.sin(aim.heading);
    const dz = Math.cos(aim.heading);
    let length = Math.min(MAX_LENGTH, aim.length);
    let hit: { x: number; z: number } | null = null;

    // Sweep the shooter circle along the aim ray.
    for (const target of aim.targets) {
      const rx = target.x - aim.x;
      const rz = target.z - aim.z;
      const along = rx * dx + rz * dz;
      if (along <= 0) continue;
      const reach = aim.radius + PHYSICS.targetRadius;
      const miss = rx * rx + rz * rz - along * along;
      if (miss >= reach * reach) continue;
      const distance = along - Math.sqrt(reach * reach - miss);
      if (distance < length) {
        length = distance;
        hit = target;
      }
    }

    const scroll = (state.clock.elapsedTime * 0.5) % SPACING;
    let count = 0;
    for (let d = aim.radius + 0.1 + scroll; d < length && count < DOTS; d += SPACING) {
      dummy.current.position.set(aim.x + dx * d, 0.035, aim.z + dz * d);
      dummy.current.rotation.set(-Math.PI / 2, 0, 0);
      dummy.current.scale.setScalar(1 - (d / (MAX_LENGTH + 1)) * 0.6);
      dummy.current.updateMatrix();
      dots.current.setMatrixAt(count++, dummy.current.matrix);
    }
    dots.current.count = count;
    dots.current.instanceMatrix.needsUpdate = true;

    ghost.current.visible = hit !== null;
    deflect.current.visible = hit !== null;
    if (hit) {
      const gx = aim.x + dx * length;
      const gz = aim.z + dz * length;
      ghost.current.position.set(gx, 0.04, gz);
      ghost.current.scale.setScalar(aim.radius);
      deflect.current.position.set(hit.x, 0.04, hit.z);
      deflect.current.rotation.y = Math.atan2(hit.x - gx, hit.z - gz);
    }
  });

  return (
    <group ref={group} visible={false}>
      <instancedMesh ref={dots} args={[undefined, undefined, DOTS]} frustumCulled={false}>
        <circleGeometry args={[0.065, 10]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.95} depthWrite={false} />
      </instancedMesh>
      <mesh ref={ghost} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[0.82, 1.08, 24]} />
        <meshBasicMaterial color="#ffffff" depthWrite={false} />
      </mesh>
      {/* Where the struck marble will go */}
      <group ref={deflect}>
        <mesh position-z={0.55}>
          <boxGeometry args={[0.055, 0.01, 0.55]} />
          <meshBasicMaterial color="#ffe14d" />
        </mesh>
        <mesh position-z={0.92} rotation-x={Math.PI / 2}>
          <coneGeometry args={[0.1, 0.2, 3]} />
          <meshBasicMaterial color="#ffe14d" />
        </mesh>
      </group>
    </group>
  );
}
