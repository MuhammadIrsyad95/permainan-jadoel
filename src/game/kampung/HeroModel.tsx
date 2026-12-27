"use client";

/**
 * A rigged GLB/GLTF hero in place of the one built in code, once there is one (config/heroModel.json, see
 * docs/ASET_INYIAK.md). Its clips are picked by name from what the player is doing; a missing clip falls back.
 */
import { useAnimations, useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

export interface HeroState {
  current: { mode: string; speed: number; fight: { move: string | null } };
}

/** The clips looked for, best first. */
const CLIPS: Record<string, readonly string[]> = {
  idle: ["idle"],
  walk: ["walk", "run", "idle"],
  run: ["run", "walk"],
  sprint: ["sprint", "run"],
  air: ["fall", "jump", "idle"],
  leap: ["jump", "fall"],
  glide: ["glide", "fall", "jump"],
  dash: ["dash", "sprint", "run"],
  slam: ["slam", "fall"],
  land: ["land", "idle"],
  charge: ["crouch", "land", "idle"],
  guard: ["guard", "block", "idle"],
  elak: ["dodge", "roll", "run"],
  wall: ["wallrun", "run"],
  sit: ["sit", "idle"],
  ride: ["ride", "sit", "idle"],
  drive: ["sit", "idle"],
};

export function HeroModel({ url, height, turn, motion }: { url: string; height: number; turn: number; motion: HeroState }) {
  // No Draco: nothing is fetched from anywhere but this site.
  const { scene, animations } = useGLTF(url, false);
  const root = useRef<THREE.Group>(null);
  const { actions, names } = useAnimations(animations, root);
  const playing = useRef<string | null>(null);
  // Stood on its feet and brought to the hero's height, whatever units it was made in.
  const fit = useMemo(() => {
    const box = new THREE.Box3().setFromObject(scene);
    const scale = height / Math.max(0.001, box.max.y - box.min.y);
    return { scale, lift: -box.min.y * scale };
  }, [scene, height]);
  useEffect(() => {
    scene.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.castShadow = true;
        o.frustumCulled = false;
      }
    });
  }, [scene]);
  useFrame(() => {
    const { mode, speed, fight } = motion.current;
    const gait = mode !== "move" ? mode : speed > 11 ? "sprint" : speed > 3.8 ? "run" : "walk";
    const wanted = fight.move ? [fight.move, "attack", ...(CLIPS[gait] ?? [])] : (CLIPS[gait] ?? []);
    const find = (name: string) => names.find((n) => n.toLowerCase() === name) ?? names.find((n) => n.toLowerCase().includes(name));
    const next = [...wanted, "idle"].map(find).find(Boolean) ?? names[0];
    if (!next || next === playing.current) return;
    if (playing.current) actions[playing.current]?.fadeOut(0.15);
    const action = actions[next];
    action?.reset().fadeIn(0.15).play();
    if (action) {
      action.setLoop(fight.move ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
      action.clampWhenFinished = Boolean(fight.move);
    }
    playing.current = next;
  });
  return (
    <group ref={root} rotation-y={turn}>
      <primitive object={scene} scale={fit.scale} position-y={fit.lift} />
    </group>
  );
}
