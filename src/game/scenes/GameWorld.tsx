"use client";

import { Physics } from "@react-three/rapier";
import { PHYSICS } from "@/config/arena";
import { useGame } from "@/store/game";
import { KelerengScene } from "./KelerengScene";

/** Offline Kelereng, loaded on demand: pulls in the Rapier WebAssembly only when a match starts. */
export default function GameWorld() {
  const paused = useGame((s) => s.paused);
  return (
    <Physics gravity={[0, PHYSICS.gravity, 0]} timeStep={PHYSICS.timeStep} paused={paused}>
      <KelerengScene />
    </Physics>
  );
}
