"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import { LeaderboardScreen, NicknamePrompt, ProfileScreen } from "@/components/screens/AccountUi";
import { CharacterScreen } from "@/components/screens/CharacterScreen";
import { FpsCounter, Hud } from "@/components/screens/Hud";
import { AboutScreen, SettingsScreen } from "@/components/screens/InfoScreens";
import { LoadingScreen } from "@/components/screens/LoadingScreen";
import { MainMenu } from "@/components/screens/MainMenu";
import { MatchSetup } from "@/components/screens/MatchSetup";
import { OnlineLobby, WaitingRoom } from "@/components/screens/OnlineLobby";
import { PetakHud } from "@/components/screens/PetakHud";
import { GameOver, PauseMenu, RotateHint } from "@/components/screens/Overlays";
import { SelectGame } from "@/components/screens/SelectGame";
import { useKeyboard } from "@/hooks/useKeyboard";
import { detectQuality } from "@/hooks/useDevice";
import { controls } from "@/game/controls/controlState";
import { setSoundEnabled } from "@/lib/audio";
import { startAccount } from "@/lib/firebase/account";
import { resume } from "@/net/session";
import { useAccount } from "@/store/account";
import { netData, useOnline } from "@/store/online";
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
  const needsNickname = useAccount((s) => s.needsNickname);
  const [hydrated, setHydrated] = useState(false);
  const [ready, setReady] = useState(false);
  const onReady = useCallback(() => setReady(true), []);
  useKeyboard();

  useEffect(() => {
    void Promise.resolve(useSettings.persist.rehydrate()).then(() => {
      useSettings.getState().set({ autoLevel: detectQuality() });
      setHydrated(true);
      // After rehydration, so a saved nickname is not overwritten by stored defaults.
      void startAccount();
      // Invite link: ?game=kelereng&room=CODE
      const params = new URLSearchParams(window.location.search);
      const invite = params.get("room");
      if (invite) {
        useOnline.setState({
          game: params.get("game") === "petak" ? "petak" : "kelereng",
          invite: invite.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6),
        });
        window.history.replaceState(null, "", window.location.pathname);
        useGame.getState().go("lobby");
      } else void resume();
    });
    // Development helper for automated play-testing.
    if (process.env.NODE_ENV !== "production") Object.assign(window, { __jadoel: useGame, __jadoelNet: netData, __jadoelControls: controls });
  }, []);

  useEffect(() => setSoundEnabled(sound), [sound]);

  // Pause when the tab or app goes to the background.
  useEffect(() => {
    const onHide = () => {
      const game = useGame.getState();
      if (document.hidden && game.screen === "game" && game.phase !== "over" && !game.online) game.setPaused(true);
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
          {screen === "menu" && needsNickname && <NicknamePrompt />}
          {screen === "profile" && <ProfileScreen />}
          {screen === "leaderboard" && <LeaderboardScreen />}
          {screen === "select" && <SelectGame />}
          {screen === "character" && <CharacterScreen />}
          {screen === "settings" && <SettingsScreen />}
          {screen === "about" && <AboutScreen />}
          {screen === "setup" && <MatchSetup />}
          {screen === "lobby" && <OnlineLobby />}
          {screen === "room" && <WaitingRoom />}
          {screen === "petak" && <PetakHud />}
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
