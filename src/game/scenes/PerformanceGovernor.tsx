"use client";

import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { QualityLevel } from "@/config/quality";
import { controls } from "@/game/controls/controlState";
import { useGame } from "@/store/game";
import { useSettings } from "@/store/settings";

const LEVELS: QualityLevel[] = ["low", "medium", "high"];
const WINDOW_SECONDS = 2.5;

/** Measures frame rate and, in AUTO mode, steps the quality down or up. The village and a chosen High are only warned about. */
export function PerformanceGovernor() {
  const sample = useRef({ time: 0, frames: 0, warmup: 3, good: 0, lowered: false, warned: false });

  useFrame((_, delta) => {
    const s = sample.current;
    // Ignore tab switches and loading hitches.
    if (delta > 0.25 || document.hidden) return;
    if (s.warmup > 0) {
      s.warmup -= delta;
      return;
    }
    s.time += delta;
    s.frames += 1;
    if (s.time < WINDOW_SECONDS) return;

    const fps = s.frames / s.time;
    controls.fps = Math.round(fps);
    s.time = 0;
    s.frames = 0;

    const { quality, autoLevel, set } = useSettings.getState();
    // For now the look never changes by itself in the village, nor when High was chosen.
    if (quality === "high" || useGame.getState().screen === "kampung") {
      s.good = 0;
      if (fps < 40 && !s.warned) {
        s.warned = true;
        console.warn(`[grafis] FPS rendah (${controls.fps}). Kualitas tidak diturunkan otomatis.`);
      }
      return;
    }
    if (quality !== "auto") return;
    const index = LEVELS.indexOf(autoLevel);
    if (fps < 40 && index > 0) {
      set({ autoLevel: LEVELS[index - 1] });
      s.lowered = true;
      s.good = 0;
      s.warmup = 2;
    } else if (fps > 57 && !s.lowered && index < LEVELS.length - 1) {
      if (++s.good >= 3) {
        set({ autoLevel: LEVELS[index + 1] });
        s.good = 0;
        s.warmup = 2;
      }
    } else {
      s.good = 0;
    }
  });

  return null;
}
