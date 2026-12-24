"use client";

import { OrbitControls } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import type { KolokColor } from "@/config/parok";
import { kolokGeometry } from "@/game/parok/kolok";

function Shard({ color }: { color: KolokColor }) {
  const geometry = useMemo(() => kolokGeometry(color), [color]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry} castShadow>
      <meshStandardMaterial vertexColors flatShading roughness={0.45} />
    </mesh>
  );
}

/**
 * The kolok on its own little stage: drag or swipe to turn it any way, wheel or
 * pinch to zoom. A separate canvas, so these gestures never reach the game.
 */
export default function KolokPreview({ color }: { color: KolokColor }) {
  return (
    <Canvas shadows="percentage" dpr={[1, 2]} camera={{ position: [0.22, 0.42, 0.55], fov: 36, near: 0.02, far: 10 }} className="touch-none">
      <hemisphereLight args={["#fff4e0", "#6d4a2f", 1.2]} />
      <directionalLight position={[1.5, 2.5, 1]} intensity={2.2} castShadow shadow-mapSize={[512, 512]} shadow-camera-left={-0.5} shadow-camera-right={0.5} shadow-camera-top={0.5} shadow-camera-bottom={-0.5} />
      <Shard color={color} />
      <mesh rotation-x={-Math.PI / 2} position-y={-0.14} receiveShadow>
        <circleGeometry args={[0.42, 32]} />
        <shadowMaterial opacity={0.3} />
      </mesh>
      {/* No polar limits, so the underside can be seen as well. */}
      <OrbitControls enablePan={false} enableDamping minDistance={0.4} maxDistance={1.3} minPolarAngle={0} maxPolarAngle={Math.PI} />
    </Canvas>
  );
}
