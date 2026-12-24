"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { QUALITY_PRESETS } from "@/config/quality";
import { Kid, type Motion } from "@/game/characters/Kid";
import { controls } from "@/game/controls/controlState";
import { radialTexture } from "@/game/environment/textures";
import { playChirp } from "@/lib/audio";
import { useGame } from "@/store/game";
import { useQualityLevel } from "@/store/settings";

const SKY_COLORS = { top: "#5b86c8", horizon: "#ffc57c" };
/** Multiplied over the sky as Magrib approaches. */
const NOON = new THREE.Color("#ffffff");
const DUSK = new THREE.Color("#b0649a");

function Sky() {
  const geometry = useMemo(() => {
    const sphere = new THREE.SphereGeometry(90, 24, 16);
    const position = sphere.attributes.position;
    const colors = new Float32Array(position.count * 3);
    const top = new THREE.Color(SKY_COLORS.top);
    const horizon = new THREE.Color(SKY_COLORS.horizon);
    const color = new THREE.Color();
    for (let i = 0; i < position.count; i++) {
      const t = Math.pow(Math.max(0, position.getY(i) / 90), 0.55);
      color.copy(horizon).lerp(top, t).toArray(colors, i * 3);
    }
    sphere.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    return sphere;
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const material = useRef<THREE.MeshBasicMaterial>(null);
  const level = useRef(0);
  useFrame((_, delta) => {
    level.current = THREE.MathUtils.damp(level.current, useGame.getState().screen === "game" ? controls.dusk : 0, 1.5, delta);
    material.current?.color.lerpColors(NOON, DUSK, level.current);
  });

  return (
    <mesh geometry={geometry}>
      <meshBasicMaterial ref={material} vertexColors side={THREE.BackSide} fog={false} depthWrite={false} />
    </mesh>
  );
}

/** The low afternoon sun behind the mountains, with a soft halo. */
function Sun() {
  const halo = useMemo(() => radialTexture("rgba(255,214,130,0.85)", "rgba(255,170,90,0)", 0.08), []);
  useEffect(() => () => halo.dispose(), [halo]);
  return (
    <group position={[-6, 17, -78]}>
      <mesh>
        <circleGeometry args={[3.6, 28]} />
        <meshBasicMaterial color="#fff0bd" fog={false} />
      </mesh>
      <sprite scale={[30, 30, 1]}>
        <spriteMaterial map={halo} transparent depthWrite={false} fog={false} />
      </sprite>
    </group>
  );
}

function Clouds() {
  const ref = useRef<THREE.Group>(null);
  useFrame((_, delta) => {
    if (ref.current) ref.current.rotation.y += delta * 0.006;
  });
  return (
    <group ref={ref}>
      {Array.from({ length: 7 }, (_, i) => {
        const a = (i / 7) * Math.PI * 2;
        return (
          <group key={i} position={[Math.sin(a) * 60, 16 + (i % 3) * 5, Math.cos(a) * 60]} rotation={[0, a, 0]}>
            {[
              [0, 0, 3.2],
              [3, -0.4, 2.3],
              [-3, -0.6, 2],
              [1.2, 1, 2.2],
            ].map(([x, y, r], j) => (
              <mesh key={j} position={[x, y, 0]} scale={[1, 0.62, 0.7]}>
                <icosahedronGeometry args={[r, 1]} />
                <meshBasicMaterial color="#ffe3c4" fog={false} />
              </mesh>
            ))}
          </group>
        );
      })}
    </group>
  );
}

/** A layangan drifting over the village. */
function Kite({ position, color, phase }: { position: [number, number, number]; color: string; phase: number }) {
  const ref = useRef<THREE.Group>(null);
  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute(
      "position",
      new THREE.Float32BufferAttribute([0, 1, 0, -0.7, 0, 0, 0.7, 0, 0, -0.7, 0, 0, 0, -0.9, 0, 0.7, 0, 0], 3),
    );
    return g;
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);

  useFrame((state) => {
    const t = state.clock.elapsedTime + phase;
    const kite = ref.current;
    if (!kite) return;
    kite.position.set(position[0] + Math.sin(t * 0.4) * 1.6, position[1] + Math.sin(t * 0.9) * 0.5, position[2]);
    kite.rotation.z = Math.sin(t * 0.7) * 0.25;
  });

  return (
    <group ref={ref} position={position} scale={1.3}>
      <mesh geometry={geometry}>
        <meshBasicMaterial color={color} side={THREE.DoubleSide} />
      </mesh>
      {[1, 2, 3, 4].map((i) => (
        <mesh key={i} position={[Math.sin(i * 2) * 0.16, -0.9 - i * 0.4, 0]} rotation-z={Math.PI / 4}>
          <planeGeometry args={[0.18, 0.18]} />
          <meshBasicMaterial color={i % 2 ? "#ffffff" : color} side={THREE.DoubleSide} />
        </mesh>
      ))}
    </group>
  );
}

function Chicken({ home, color, phase }: { home: [number, number]; color: string; phase: number }) {
  const ref = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  useFrame((state) => {
    const t = state.clock.elapsedTime * 0.35 + phase;
    const chicken = ref.current;
    if (!chicken || !headRef.current) return;
    // Walk a little, then stop to peck.
    const walk = t + Math.sin(t * 2) * 0.45;
    const x = home[0] + Math.sin(walk) * 1.4;
    const z = home[1] + Math.cos(walk * 0.8) * 1.1;
    chicken.rotation.y = Math.atan2(x - chicken.position.x, z - chicken.position.z) || chicken.rotation.y;
    chicken.position.set(x, 0, z);
    const pecking = Math.cos(t * 2) < -0.3;
    headRef.current.rotation.x = pecking ? 0.5 + Math.abs(Math.sin(t * 22)) * 0.6 : 0;
  });
  return (
    <group ref={ref}>
      <mesh position-y={0.28} scale={[0.8, 0.85, 1.15]} castShadow>
        <icosahedronGeometry args={[0.2, 1]} />
        <meshLambertMaterial color={color} flatShading />
      </mesh>
      <mesh position={[0, 0.4, -0.22]} rotation-x={-0.7}>
        <coneGeometry args={[0.09, 0.25, 5]} />
        <meshLambertMaterial color={color} flatShading />
      </mesh>
      <group ref={headRef} position={[0, 0.36, 0.14]}>
        <mesh position={[0, 0.12, 0.08]} castShadow>
          <icosahedronGeometry args={[0.1, 1]} />
          <meshLambertMaterial color={color} flatShading />
        </mesh>
        <mesh position={[0, 0.11, 0.2]} rotation-x={Math.PI / 2}>
          <coneGeometry args={[0.035, 0.09, 4]} />
          <meshLambertMaterial color="#ffa000" />
        </mesh>
        <mesh position={[0, 0.23, 0.08]}>
          <boxGeometry args={[0.03, 0.07, 0.1]} />
          <meshLambertMaterial color="#d32f2f" />
        </mesh>
      </group>
      {[-0.07, 0.07].map((x) => (
        <mesh key={x} position={[x, 0.07, 0]}>
          <boxGeometry args={[0.03, 0.15, 0.03]} />
          <meshLambertMaterial color="#ffa000" />
        </mesh>
      ))}
    </group>
  );
}

/** A friend watching from the pos ronda. */
function Spectator() {
  const motion = useRef<Motion>("sit");
  return (
    <group position={[12.1, 0.3, -5.95]} rotation={[0, Math.atan2(-13.2, 6.5), 0]}>
      <Kid motion={motion} look={{ outfit: "pramuka", hair: "kuncir", hat: "polos", skin: "#f1c29b" }} />
    </group>
  );
}

function BirdSong() {
  const next = useRef(4);
  useFrame((state) => {
    if (state.clock.elapsedTime < next.current) return;
    next.current = state.clock.elapsedTime + 5 + Math.random() * 9;
    playChirp();
  });
  return null;
}

export function Ambient() {
  const preset = QUALITY_PRESETS[useQualityLevel()];
  return (
    <group>
      <Sky />
      <Sun />
      <Clouds />
      <BirdSong />
      <Kite position={[-9, 9.5, -22]} color="#e53935" phase={0} />
      {preset.ambientLife && (
        <>
          <Kite position={[12, 11, -24]} color="#8e24aa" phase={2.4} />
          <Chicken home={[-7.5, -5]} color="#f5f0e0" phase={0} />
          <Chicken home={[8.5, 5.5]} color="#8d4a24" phase={2} />
          <Chicken home={[8, -7]} color="#d98c3f" phase={4} />
          <Spectator />
        </>
      )}
    </group>
  );
}
