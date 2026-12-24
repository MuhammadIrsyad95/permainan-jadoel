"use client";

import { Canvas } from "@react-three/fiber";
import { useRef } from "react";
import type { CharacterLook } from "@/config/character";
import { Kid, type Motion } from "@/game/characters/Kid";

/** The chosen character, standing and looking about. */
export default function CharacterPreview({ look }: { look: CharacterLook }) {
  const motion = useRef<Motion>("idle");
  return (
    <Canvas dpr={[1, 1.5]} camera={{ position: [0, 1.05, 2.7], fov: 36 }} onCreated={({ camera }) => camera.lookAt(0, 0.82, 0)}>
      <hemisphereLight args={["#fff6e0", "#8a6a48", 1.7]} />
      <directionalLight position={[1.5, 2.5, 2]} intensity={1.6} />
      <Kid look={look} motion={motion} />
    </Canvas>
  );
}
