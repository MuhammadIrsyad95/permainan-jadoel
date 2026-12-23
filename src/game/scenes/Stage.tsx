"use client";

import { Environment, Lightformer } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { lazy, Suspense, useRef } from "react";
import * as THREE from "three";
import { QUALITY_PRESETS } from "@/config/quality";
import { CameraRig, PREVIEW_SPOT } from "@/game/camera/CameraRig";
import { Kid, type Motion } from "@/game/characters/Kid";
import { Ambient } from "@/game/environment/Ambient";
import { Village } from "@/game/environment/Village";
import { useGame } from "@/store/game";
import { useQualityLevel, useSettings } from "@/store/settings";
import { PerformanceGovernor } from "./PerformanceGovernor";

const GameWorld = lazy(() => import("./GameWorld"));
const OnlineKelerengScene = lazy(() => import("./OnlineKelerengScene"));
const PetakScene = lazy(() => import("./PetakScene"));

function Lights() {
  const preset = QUALITY_PRESETS[useQualityLevel()];
  return (
    <>
      <hemisphereLight args={["#cfe6ff", "#a9713f", 1.35]} />
      {/* Low, warm afternoon sun. Re-keyed so a new shadow map size is applied. */}
      <directionalLight
        key={preset.shadowMapSize}
        position={[13, 14, 7]}
        intensity={2.3}
        color="#ffd29a"
        castShadow={preset.shadows}
        shadow-mapSize={[preset.shadowMapSize, preset.shadowMapSize]}
        shadow-camera-left={-19}
        shadow-camera-right={19}
        shadow-camera-top={19}
        shadow-camera-bottom={-19}
        shadow-camera-near={1}
        shadow-camera-far={60}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
      />
    </>
  );
}

/** The player's character, shown on the menu and customisation screens. */
function MenuKid() {
  const look = useSettings((s) => s.look);
  const screen = useGame((s) => s.screen);
  const motion = useRef<Motion>("idle");
  const group = useRef<THREE.Group>(null);
  useFrame((state) => {
    if (group.current) {
      group.current.rotation.y = screen === "character" ? Math.sin(state.clock.elapsedTime * 0.5) * 0.6 : 0.3;
    }
  });
  return (
    <group ref={group} position={PREVIEW_SPOT}>
      <Kid look={look} motion={motion} />
    </group>
  );
}

function FirstFrame({ onReady }: { onReady: () => void }) {
  const frames = useRef(0);
  useFrame(() => {
    if (++frames.current === 3) onReady();
  });
  return null;
}

export default function Stage({ onReady }: { onReady: () => void }) {
  const preset = QUALITY_PRESETS[useQualityLevel()];
  const screen = useGame((s) => s.screen);
  const online = useGame((s) => s.online !== null);
  const inGame = screen === "game";
  const matchId = useGame((s) => s.matchId);

  return (
    <Canvas
      className="touch-none"
      shadows="percentage"
      dpr={[1, preset.dpr]}
      camera={{ position: [0, 5, 11], fov: 44, near: 0.1, far: 220 }}
      gl={{ antialias: true, powerPreference: "high-performance" }}
    >
      <color attach="background" args={["#ffe2b0"]} />
      <fog attach="fog" args={["#f3d6ab", 34, 85]} />
      <Lights />
      {/* Generated in-scene reflections for the glass marbles; nothing is downloaded. */}
      <Environment resolution={64} frames={1}>
        <color attach="background" args={["#9cc8f0"]} />
        <Lightformer intensity={4} color="#fff2d0" position={[4, 5, 2]} scale={4} />
        <Lightformer intensity={1.6} color="#ffffff" position={[-5, 2, -3]} scale={[6, 2, 1]} />
        <Lightformer intensity={0.8} color="#c98d55" position={[0, -4, 0]} rotation-x={-Math.PI / 2} scale={10} />
      </Environment>
      {screen === "petak" ? (
        <Suspense fallback={null}>
          <PetakScene />
        </Suspense>
      ) : (
        <>
          <Village />
          <Ambient />
          <CameraRig />
          {inGame ? (
            <Suspense fallback={null}>{online ? <OnlineKelerengScene key={matchId} /> : <GameWorld key={matchId} />}</Suspense>
          ) : (
            <MenuKid />
          )}
        </>
      )}
      <PerformanceGovernor />
      <FirstFrame onReady={onReady} />
    </Canvas>
  );
}
