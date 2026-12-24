"use client";

import { useEffect, useMemo } from "react";
import type { MarbleLook } from "@/config/marbles";
import { marbleTexture, radialTexture } from "@/game/environment/textures";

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

/** Flat soft shadow that follows a marble; also the only shadow on low quality. */
export function useContactShadow() {
  const texture = useMemo(() => radialTexture("rgba(40,20,5,0.55)", "rgba(40,20,5,0)", 0.15), []);
  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}
