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
import { STAGES } from "@/config/stages";
import { controls } from "@/game/controls/controlState";
import { StageView } from "@/game/environment/StageView";
import { stageOf } from "@/shared/kelereng/setup";
import { useGame } from "@/store/game";
import { useQualityLevel, useSettings } from "@/store/settings";
import { loadVillage } from "@/store/villageLoad";
import { PerformanceGovernor } from "./PerformanceGovernor";

const KelerengScene = lazy(() => import("./KelerengScene"));
const OnlineKelerengScene = lazy(() => import("./OnlineKelerengScene"));
const PetakScene = lazy(() => import("./PetakScene"));
const KampungScene = lazy(loadVillage);
const ParokScene = lazy(() => import("@/game/parok/ParokScene"));

/** Golden hour: warm, but bright enough to read every marble. */
const DAY = { sky: new THREE.Color("#ffcd85"), fog: new THREE.Color("#f2c28c"), sun: new THREE.Color("#ffc57a"), air: new THREE.Color("#d5e2ff") };
const MAGRIB = { sky: new THREE.Color("#8a5a86"), fog: new THREE.Color("#8d5f78"), sun: new THREE.Color("#ff7a3d"), air: new THREE.Color("#7d78b8") };

/** Warm afternoon light that turns to dusk. Only colours change, so it costs nothing. */
function Lights() {
  const preset = QUALITY_PRESETS[useQualityLevel()];
  const sun = useRef<THREE.DirectionalLight>(null);
  const air = useRef<THREE.HemisphereLight>(null);
  const level = useRef(0);
  useFrame(({ scene }, delta) => {
    const goal = useGame.getState().screen === "game" ? controls.dusk : 0;
    level.current = THREE.MathUtils.damp(level.current, goal, 1.5, delta);
    const t = level.current;
    if (sun.current) {
      sun.current.color.lerpColors(DAY.sun, MAGRIB.sun, t);
      sun.current.intensity = 2.4 - t * 1;
    }
    if (air.current) {
      air.current.color.lerpColors(DAY.air, MAGRIB.air, t);
      air.current.intensity = 1.35 - t * 0.3;
    }
    if (scene.background instanceof THREE.Color) scene.background.lerpColors(DAY.sky, MAGRIB.sky, t);
    scene.fog?.color.lerpColors(DAY.fog, MAGRIB.fog, t);
  });
  return (
    <>
      <hemisphereLight ref={air} args={["#cfe6ff", "#a9713f", 1.35]} />
      {/* Low, warm afternoon sun. Re-keyed so a new shadow map size is applied. */}
      <directionalLight
        ref={sun}
        key={preset.shadowMapSize}
        position={[14, 11.5, 7]}
        intensity={2.4}
        color="#ffc57a"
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
  const setup = useGame((s) => s.setup);
  const stage = inGame && !online ? stageOf(setup) : STAGES.halaman;

  return (
    <Canvas
      className="touch-none"
      shadows="percentage"
      dpr={[1, preset.dpr]}
      camera={{ position: [0, 5, 11], fov: 44, near: 0.1, far: 220 }}
      gl={{ antialias: true, powerPreference: "high-performance" }}
    >
      <color attach="background" args={["#ffcd85"]} />
      <fog attach="fog" args={["#f2c28c", 34, 88]} />
      {/* The village brings its own evening sun. */}
      {screen !== "kampung" && <Lights />}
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
      ) : screen === "kampung" ? (
        <Suspense fallback={null}>
          <KampungScene />
        </Suspense>
      ) : screen === "parok" ? (
        <>
          <Village />
          <Ambient />
          <Suspense fallback={null}>
            <ParokScene />
          </Suspense>
        </>
      ) : (
        <>
          <Village shape={stage.shape} />
          {inGame && <StageView stage={stage} />}
          <Ambient />
          <CameraRig />
          {inGame ? (
            <Suspense fallback={null}>{online ? <OnlineKelerengScene key={matchId} /> : <KelerengScene key={matchId} />}</Suspense>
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
