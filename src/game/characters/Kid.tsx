"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type ReactNode, type RefObject } from "react";
import * as THREE from "three";
import { OUTFITS, type CharacterLook } from "@/config/character";
import { radialTexture } from "@/game/environment/textures";

export type Motion = "idle" | "walk" | "crouch" | "cheer" | "sit" | "throw";

/** The right arm while throwing: swing (negative is forward) and reach away from the body. */
export interface ArmPose {
  swing: number;
  spread: number;
}

const damp = THREE.MathUtils.damp;

/** Stylised low-poly child, about 1.6 units tall, facing +z. */
export function Kid({
  look,
  motion,
  arm,
  grip,
}: {
  look: CharacterLook;
  motion: RefObject<Motion>;
  /** Drives the right arm directly in the "throw" motion. */
  arm?: RefObject<ArmPose>;
  /** Held in the right hand. */
  grip?: ReactNode;
}) {
  const outfit = OUTFITS[look.outfit];
  const hips = useRef<THREE.Group>(null);
  const torso = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const thighs = [useRef<THREE.Group>(null), useRef<THREE.Group>(null)];
  const knees = [useRef<THREE.Group>(null), useRef<THREE.Group>(null)];
  const arms = [useRef<THREE.Group>(null), useRef<THREE.Group>(null)];

  const shade = useMemo(() => radialTexture("rgba(40,22,8,0.5)", "rgba(40,22,8,0)", 0.2), []);
  useEffect(() => () => shade.dispose(), [shade]);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const mode = motion.current;
    const stride = mode === "walk" ? Math.sin(t * 9) : 0;
    const breathe = Math.sin(t * 2.2);

    const hipY =
      mode === "throw" ? 0.4 : mode === "crouch" ? 0.29 : mode === "sit" ? 0.56 : mode === "cheer" ? 0.56 + Math.abs(Math.sin(t * 8)) * 0.18 : 0.56;
    const hip = hips.current;
    if (hip) hip.position.y = damp(hip.position.y, hipY + (mode === "walk" ? Math.abs(stride) * 0.04 : 0), 14, delta);

    const bend = (ref: RefObject<THREE.Group | null>, x: number, z = 0) => {
      const group = ref.current;
      if (!group) return;
      group.rotation.x = damp(group.rotation.x, x, 14, delta);
      group.rotation.z = damp(group.rotation.z, z, 14, delta);
    };

    for (const i of [0, 1]) {
      const side = i === 0 ? -1 : 1;
      const swing = stride * side;
      if (mode === "throw") {
        // Left foot forward, knees soft, the free arm out for balance.
        bend(thighs[i], i === 1 ? -0.95 : 0.1, side * 0.1);
        bend(knees[i], i === 1 ? 1.1 : 0.8);
        if (i === 1) bend(arms[i], -0.6, 0.7);
        else if (arm && arms[0].current) arms[0].current.rotation.set(arm.current.swing, 0, -arm.current.spread);
      } else if (mode === "crouch") {
        bend(thighs[i], -1.4, side * 0.12);
        bend(knees[i], 2.2);
        bend(arms[i], i === 0 ? -1.25 : -0.7, side * 0.12);
      } else if (mode === "sit") {
        bend(thighs[i], -1.5);
        bend(knees[i], 1.5);
        bend(arms[i], -0.4, side * 0.15);
      } else if (mode === "cheer") {
        bend(thighs[i], 0);
        bend(knees[i], 0);
        bend(arms[i], 0, side * (2.6 + Math.sin(t * 10) * 0.25));
      } else {
        bend(thighs[i], swing * 0.7);
        bend(knees[i], mode === "walk" ? Math.max(0, -swing) * 0.8 : 0);
        bend(arms[i], -swing * 0.8, side * (0.18 + breathe * 0.02));
      }
    }

    bend(torso, mode === "throw" ? 0.45 : mode === "crouch" ? 0.4 : mode === "walk" ? 0.08 : 0);
    if (torso.current) torso.current.scale.y = 1 + breathe * 0.012;
    const headGroup = head.current;
    if (headGroup) {
      headGroup.rotation.x = damp(headGroup.rotation.x, mode === "crouch" ? -0.2 : 0, 10, delta);
      headGroup.rotation.y = mode === "idle" ? Math.sin(t * 0.6) * 0.25 : damp(headGroup.rotation.y, 0, 10, delta);
    }
  });

  const skin = <meshLambertMaterial color={look.skin} />;
  const shirt = <meshLambertMaterial color={outfit.shirt} />;
  const bottom = <meshLambertMaterial color={outfit.bottom} />;
  const trim = <meshLambertMaterial color={outfit.trim} />;
  const hair = <meshLambertMaterial color="#1d1310" />;

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position-y={0.025}>
        <planeGeometry args={[1.1, 1.1]} />
        <meshBasicMaterial map={shade} transparent depthWrite={false} />
      </mesh>

      <group ref={hips} position-y={0.56}>
        <mesh castShadow>
          <boxGeometry args={[0.38, 0.17, 0.25]} />
          {bottom}
        </mesh>

        {[0, 1].map((i) => (
          <group key={i} ref={thighs[i]} position={[i === 0 ? -0.11 : 0.11, -0.02, 0]}>
            <mesh position-y={-0.11} castShadow>
              <capsuleGeometry args={[0.085, 0.12, 3, 8]} />
              {bottom}
            </mesh>
            <group ref={knees[i]} position-y={-0.26}>
              <mesh position-y={-0.1} castShadow>
                <capsuleGeometry args={[0.065, 0.14, 3, 8]} />
                {skin}
              </mesh>
              {/* Sandal jepit */}
              <mesh position={[0, -0.245, 0.05]} castShadow>
                <boxGeometry args={[0.14, 0.05, 0.25]} />
                <meshLambertMaterial color="#1e88e5" />
              </mesh>
              <mesh position={[0, -0.2, 0.04]}>
                <boxGeometry args={[0.12, 0.07, 0.18]} />
                {skin}
              </mesh>
            </group>
          </group>
        ))}

        <group ref={torso} position-y={0.06}>
          <mesh position-y={0.23} castShadow>
            <capsuleGeometry args={[0.2, 0.16, 4, 10]} />
            {shirt}
          </mesh>
          {/* Collar and tie / neckerchief / chest stripe */}
          {look.outfit === "rudi" ? (
            <mesh position={[0, 0.09, 0]}>
              {/* Gold sash */}
              <cylinderGeometry args={[0.212, 0.212, 0.1, 12]} />
              {trim}
            </mesh>
          ) : look.outfit === "kaos" ? (
            <mesh position={[0, 0.24, 0]}>
              <cylinderGeometry args={[0.206, 0.206, 0.09, 12]} />
              {trim}
            </mesh>
          ) : (
            <mesh position={[0, 0.27, 0.2]} rotation={[Math.PI, 0, 0]}>
              <coneGeometry args={[0.07, 0.24, 4]} />
              {trim}
            </mesh>
          )}

          {[0, 1].map((i) => (
            <group key={i} ref={arms[i]} position={[i === 0 ? -0.245 : 0.245, 0.37, 0]}>
              <mesh position-y={-0.07} castShadow>
                <capsuleGeometry args={[0.072, 0.09, 3, 8]} />
                {shirt}
              </mesh>
              <mesh position-y={-0.23} castShadow>
                <capsuleGeometry args={[0.05, 0.15, 3, 8]} />
                {skin}
              </mesh>
              <mesh position-y={-0.36}>
                <sphereGeometry args={[0.065, 8, 8]} />
                {skin}
              </mesh>
              {i === 0 && grip && <group position-y={-0.38}>{grip}</group>}
            </group>
          ))}

          <group ref={head} position-y={0.52}>
            <mesh position-y={0.22} castShadow>
              <sphereGeometry args={[0.3, 20, 16]} />
              {skin}
            </mesh>
            {[-1, 1].map((side) => (
              <group key={side}>
                <mesh position={[side * 0.105, 0.24, 0.277]} scale={[1, 1.35, 0.6]}>
                  <sphereGeometry args={[0.036, 8, 8]} />
                  <meshBasicMaterial color="#201512" />
                </mesh>
                <mesh position={[side * 0.093, 0.262, 0.3]}>
                  <sphereGeometry args={[0.012, 6, 6]} />
                  <meshBasicMaterial color="#ffffff" />
                </mesh>
                <mesh position={[side * 0.18, 0.15, 0.233]} scale={[1, 0.65, 0.4]}>
                  <sphereGeometry args={[0.052, 8, 8]} />
                  <meshBasicMaterial color="#e8806e" />
                </mesh>
                <mesh position={[side * 0.295, 0.21, 0]} scale={[0.5, 1, 0.8]}>
                  <sphereGeometry args={[0.07, 8, 8]} />
                  {skin}
                </mesh>
              </group>
            ))}
            <mesh position={[0, 0.13, 0.275]} rotation={[0, 0, Math.PI]}>
              <torusGeometry args={[0.062, 0.013, 6, 12, Math.PI]} />
              <meshBasicMaterial color="#7a2f24" />
            </mesh>

            {/* Hair cap, tilted back to leave the face clear */}
            <mesh position={[0, 0.245, -0.012]} rotation={[-0.42, 0, 0]} castShadow>
              <sphereGeometry args={[0.318, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
              {hair}
            </mesh>
            {look.hair === "poni" &&
              [-0.14, 0, 0.14].map((x) => (
                <mesh key={x} position={[x, 0.41, 0.22]} scale={[1.1, 0.75, 0.7]}>
                  <sphereGeometry args={[0.1, 8, 8]} />
                  {hair}
                </mesh>
              ))}
            {look.hair === "kuncir" &&
              [-1, 1].map((side) => (
                <group key={side} position={[side * 0.33, 0.28, -0.08]}>
                  <mesh castShadow>
                    <sphereGeometry args={[0.13, 10, 10]} />
                    {hair}
                  </mesh>
                  <mesh position={[-side * 0.08, 0.02, 0]}>
                    <sphereGeometry args={[0.065, 8, 8]} />
                    <meshLambertMaterial color="#e53935" />
                  </mesh>
                </group>
              ))}

            {look.hat === "peci" && (
              <mesh position={[0, 0.51, -0.02]} scale={[1, 1, 1.12]} castShadow>
                <cylinderGeometry args={[0.2, 0.225, 0.14, 16]} />
                <meshLambertMaterial color="#151515" />
              </mesh>
            )}
            {look.hat === "destar" && (
              <group position={[0, 0.45, -0.01]}>
                {/* Tied headcloth with a folded peak */}
                <mesh rotation={[-0.18, 0, 0]} castShadow>
                  <cylinderGeometry args={[0.235, 0.29, 0.13, 16]} />
                  {trim}
                </mesh>
                <mesh position={[0.08, 0.11, 0.02]} rotation={[0, 0, -0.45]} castShadow>
                  <coneGeometry args={[0.1, 0.22, 4]} />
                  {trim}
                </mesh>
              </group>
            )}
            {look.hat === "topi" && (
              <group position={[0, 0.37, 0]}>
                <mesh position-y={0.04} castShadow>
                  <sphereGeometry args={[0.305, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.42]} />
                  <meshLambertMaterial color="#c62828" />
                </mesh>
                <mesh position={[0, 0.12, 0.3]} rotation={[0.12, 0, 0]} castShadow>
                  <boxGeometry args={[0.3, 0.035, 0.24]} />
                  <meshLambertMaterial color="#c62828" />
                </mesh>
              </group>
            )}
          </group>
        </group>
      </group>
    </group>
  );
}
