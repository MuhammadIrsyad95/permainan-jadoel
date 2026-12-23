"use client";

import { CoefficientCombineRule, CuboidCollider, CylinderCollider, RigidBody } from "@react-three/rapier";
import { ARENA } from "@/config/arena";

const WALL_SEGMENTS = 24;

const ROCKS: { x: number; z: number; r: number }[] = [
  { x: -6.6, z: -3.4, r: 0.36 },
  { x: 6.9, z: -1.8, r: 0.28 },
  { x: 5.2, z: 5.3, r: 0.42 },
  { x: -4.9, z: 5.9, r: 0.3 },
  { x: -1.4, z: -7.3, r: 0.33 },
];

/** Static colliders: the ground, a low boundary of bamboo logs and a few rocks. */
export function Arena() {
  const segmentLength = (Math.PI * 2 * ARENA.wallRadius) / WALL_SEGMENTS;
  return (
    <>
      <RigidBody type="fixed" colliders={false}>
        {/* Dirt barely bounces, whatever lands on it. */}
        <CuboidCollider
          args={[30, 0.5, 30]}
          position={[0, -0.5, 0]}
          friction={0.7}
          restitution={0.15}
          restitutionCombineRule={CoefficientCombineRule.Min}
        />
        {Array.from({ length: WALL_SEGMENTS }, (_, i) => {
          const a = (i / WALL_SEGMENTS) * Math.PI * 2;
          return (
            <CuboidCollider
              key={i}
              args={[segmentLength / 2 + 0.05, 1.5, 0.15]}
              position={[Math.sin(a) * (ARENA.wallRadius + 0.15), 1.5, Math.cos(a) * (ARENA.wallRadius + 0.15)]}
              rotation={[0, a, 0]}
              restitution={0.4}
            />
          );
        })}
        {ROCKS.map((rock, i) => (
          <CylinderCollider key={i} args={[0.3, rock.r * 0.9]} position={[rock.x, 0.3, rock.z]} restitution={0.55} />
        ))}
      </RigidBody>

      {Array.from({ length: WALL_SEGMENTS }, (_, i) => {
        const a = (i / WALL_SEGMENTS) * Math.PI * 2;
        return (
          <mesh
            key={i}
            position={[Math.sin(a) * (ARENA.wallRadius + 0.12), 0.11, Math.cos(a) * (ARENA.wallRadius + 0.12)]}
            rotation={[0, a, Math.PI / 2]}
            castShadow
            receiveShadow
          >
            <cylinderGeometry args={[0.11, 0.11, segmentLength - 0.12, 7]} />
            <meshLambertMaterial color={i % 2 ? "#b98f4b" : "#a67c3d"} flatShading />
          </mesh>
        );
      })}
      {ROCKS.map((rock, i) => (
        <mesh key={i} position={[rock.x, rock.r * 0.35, rock.z]} scale={[1, 0.7, 1]} rotation={[0, i * 1.7, 0]} castShadow receiveShadow>
          <dodecahedronGeometry args={[rock.r, 0]} />
          <meshLambertMaterial color="#8f877b" flatShading />
        </mesh>
      ))}
    </>
  );
}
