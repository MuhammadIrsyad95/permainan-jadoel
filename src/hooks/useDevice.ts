"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import type { QualityLevel } from "@/config/quality";

function useMediaQuery(query: string) {
  const subscribe = useCallback(
    (notify: () => void) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", notify);
      return () => list.removeEventListener("change", notify);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
}

export const useIsTouch = () => useMediaQuery("(pointer: coarse)");
export const useIsPortrait = () => useMediaQuery("(orientation: portrait)");

/** First guess for AUTO graphics; the frame-rate monitor corrects it later. */
export function detectQuality(): QualityLevel {
  const cores = navigator.hardwareConcurrency || 4;
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
  if (window.matchMedia("(pointer: coarse)").matches) return memory <= 4 || cores <= 4 ? "low" : "medium";
  return cores >= 8 && memory >= 8 ? "high" : "medium";
}

export function useFullscreen() {
  const [supported, setSupported] = useState(false);
  const [active, setActive] = useState(false);

  useEffect(() => {
    const update = () => {
      // iPhone Safari has no element fullscreen; the button is hidden there.
      setSupported(Boolean(document.fullscreenEnabled));
      setActive(Boolean(document.fullscreenElement));
    };
    update();
    document.addEventListener("fullscreenchange", update);
    return () => document.removeEventListener("fullscreenchange", update);
  }, []);

  const toggle = useCallback(async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else {
        await document.documentElement.requestFullscreen();
        const orientation = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
        await orientation.lock?.("landscape");
      }
    } catch {
      // Orientation lock and fullscreen are best-effort.
    }
  }, []);

  return { supported, active, toggle };
}
