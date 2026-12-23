"use client";

import { BallCollider, CoefficientCombineRule, RigidBody, type CollisionEnterPayload, type RapierRigidBody } from "@react-three/rapier";
import { useEffect, useMemo, useState } from "react";
import { PHYSICS } from "@/config/arena";
import type { MarbleLook } from "@/config/marbles";
import { marbleTexture, radialTexture } from "@/game/environment/textures";
import { playClack } from "@/lib/audio";

type Vec3 = [number, number, number];

/** Just the glass ball, also used for the marble waiting in the player's hand. */
export function MarbleMesh({ look, radius, metal = false }: { look: MarbleLook; radius: number; metal?: boolean }) {
  const texture = useMemo(() => marbleTexture(look), [look]);
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <mesh castShadow scale={radius}>
      <sphereGeometry args={[1, 28, 20]} />
      <meshStandardMaterial
        map={texture}
        roughness={0.06}
        metalness={metal ? 0.65 : 0.15}
        envMapIntensity={1.5}
        emissive={look.base}
        emissiveIntensity={0.12}
      />
    </mesh>
  );
}

function onHit({ target, other }: CollisionEnterPayload) {
  if (!other.rigidBodyObject?.name.startsWith("marble") || !target.rigidBody) return;
  const a = target.rigidBody.linvel();
  const b = other.rigidBody?.linvel() ?? { x: 0, z: 0 };
  playClack(Math.min(1, Math.hypot(a.x - b.x, a.z - b.z) / 8));
}

interface MarbleBodyProps {
  name: string;
  look: MarbleLook;
  radius: number;
  density: number;
  position: Vec3;
  velocity?: Vec3;
  metal?: boolean;
  register: (body: RapierRigidBody | null) => void;
}

export function MarbleBody({ name, look, radius, density, position, velocity, metal, register }: MarbleBodyProps) {
  // Initial values only: a new array identity on re-render must not teleport the marble.
  const [initial] = useState(() => ({
    position,
    velocity: velocity ?? ([0, 0, 0] as Vec3),
    // Start already rolling instead of skidding.
    spin: velocity ? ([velocity[2] / radius, 0, -velocity[0] / radius] as Vec3) : ([0, 0, 0] as Vec3),
  }));

  return (
    <RigidBody
      ref={register}
      name={`marble-${name}`}
      colliders={false}
      position={initial.position}
      linearVelocity={initial.velocity}
      angularVelocity={initial.spin}
      linearDamping={0.15}
      angularDamping={0.3}
      ccd
      onCollisionEnter={onHit}
    >
      {/* Glass is slippery: more friction makes a spinning shooter climb over what it hits. */}
      <BallCollider
        args={[radius]}
        density={density}
        restitution={0.9}
        friction={0.04}
        frictionCombineRule={CoefficientCombineRule.Min}
      />
      <MarbleMesh look={look} radius={radius} metal={metal} />
    </RigidBody>
  );
}

/** Flat soft shadow that follows a marble; also the only shadow on low quality. */
export function useContactShadow() {
  const texture = useMemo(() => radialTexture("rgba(40,20,5,0.55)", "rgba(40,20,5,0)", 0.15), []);
  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}

export const restingHeight = (radius: number = PHYSICS.targetRadius) => radius + 0.001;
