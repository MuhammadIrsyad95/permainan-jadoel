"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import { CharacterScreen } from "@/components/screens/CharacterScreen";
import { FpsCounter, Hud } from "@/components/screens/Hud";
import { AboutScreen, SettingsScreen } from "@/components/screens/InfoScreens";
import { LoadingScreen } from "@/components/screens/LoadingScreen";
import { MainMenu } from "@/components/screens/MainMenu";
import { MatchSetup } from "@/components/screens/MatchSetup";
import { GameOver, PauseMenu, RotateHint } from "@/components/screens/Overlays";
import { SelectGame } from "@/components/screens/SelectGame";
import { useKeyboard } from "@/hooks/useKeyboard";
import { detectQuality } from "@/hooks/useDevice";
import { setSoundEnabled } from "@/lib/audio";
import { useGame } from "@/store/game";
import { useSettings } from "@/store/settings";

// Three.js needs the browser, and is split into its own chunk.
const Stage = dynamic(() => import("@/game/scenes/Stage"), { ssr: false });

export function GameShell() {
  const screen = useGame((s) => s.screen);
  const phase = useGame((s) => s.phase);
  const paused = useGame((s) => s.paused);
  const matchId = useGame((s) => s.matchId);
  const sound = useSettings((s) => s.sound);
  const showFps = useSettings((s) => s.showFps);
  const [hydrated, setHydrated] = useState(false);
  const [ready, setReady] = useState(false);
  const onReady = useCallback(() => setReady(true), []);
  useKeyboard();

  useEffect(() => {
    void Promise.resolve(useSettings.persist.rehydrate()).then(() => {
      useSettings.getState().set({ autoLevel: detectQuality() });
      setHydrated(true);
    });
    // Development helper for automated play-testing.
    if (process.env.NODE_ENV !== "production") Object.assign(window, { __jadoel: useGame });
  }, []);

  useEffect(() => setSoundEnabled(sound), [sound]);

  // Pause when the tab or app goes to the background.
  useEffect(() => {
    const onHide = () => {
      const game = useGame.getState();
      if (document.hidden && game.screen === "game" && game.phase !== "over") game.setPaused(true);
    };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, []);

  return (
    <main className="fixed inset-0 overflow-hidden">
      {hydrated && <Stage onReady={onReady} />}

      {ready && (
        <>
          {screen === "menu" && <MainMenu />}
          {screen === "select" && <SelectGame />}
          {screen === "character" && <CharacterScreen />}
          {screen === "settings" && <SettingsScreen />}
          {screen === "about" && <AboutScreen />}
          {screen === "setup" && <MatchSetup />}
          {screen === "game" && (
            <>
              <Hud />
              {phase === "over" && <GameOver />}
              {paused && <PauseMenu />}
              <RotateHint key={matchId} />
            </>
          )}
          {showFps && <FpsCounter />}
        </>
      )}

      <LoadingScreen done={ready} />
    </main>
  );
}
