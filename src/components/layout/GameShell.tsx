"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import { LeaderboardScreen, NicknamePrompt, ProfileScreen } from "@/components/screens/AccountUi";
import { CharacterScreen } from "@/components/screens/CharacterScreen";
import { FpsCounter, Hud } from "@/components/screens/Hud";
import { AboutScreen, SettingsScreen } from "@/components/screens/InfoScreens";
import { LoadingScreen } from "@/components/screens/LoadingScreen";
import { MainMenu } from "@/components/screens/MainMenu";
import { VillageLoading } from "@/components/screens/VillageLoading";
import { MatchSetup } from "@/components/screens/MatchSetup";
import { OnlineLobby, WaitingRoom } from "@/components/screens/OnlineLobby";
import { PetakHud } from "@/components/screens/PetakHud";
import { ParokScreen } from "@/components/screens/parok/ParokScreen";
import { AdventureScreen } from "@/components/screens/AdventureScreen";
import { ChallengeScreen } from "@/components/screens/ChallengeScreen";
import { GameOver } from "@/components/screens/GameOver";
import { HallScreen } from "@/components/screens/HallScreen";
import { HelpModal } from "@/components/screens/Help";
import { ModeScreen } from "@/components/screens/ModeScreen";
import { PauseMenu, RotateHint } from "@/components/screens/Overlays";
import { Tutorial } from "@/components/screens/Tutorial";
import { SelectGame } from "@/components/screens/SelectGame";
import { useKeyboard } from "@/hooks/useKeyboard";
import { detectQuality } from "@/hooks/useDevice";
import { FEATURES } from "@/config/features";
import { controls } from "@/game/controls/controlState";
import { setSoundEnabled } from "@/lib/audio";
import { startAccount } from "@/lib/firebase/account";
import { resume } from "@/net/session";
import { useAccount } from "@/store/account";
import { netData, useOnline } from "@/store/online";
import { useGame } from "@/store/game";
import { useProgress } from "@/store/progress";
import { useSettings } from "@/store/settings";
import { useVillageLoad } from "@/store/villageLoad";

// Three.js needs the browser, and is split into its own chunk.
const Stage = dynamic(() => import("@/game/scenes/Stage"), { ssr: false });
// The village brings its map data with it, so none of it is fetched until the village is opened.
const KampungScreen = dynamic(() => import("@/components/screens/KampungScreen").then((m) => m.KampungScreen), { ssr: false });
const LandscapeGate = dynamic(() => import("@/components/screens/kampung/LandscapeGate").then((m) => m.LandscapeGate), { ssr: false });
const KampungReturn = dynamic(() => import("@/components/screens/kampung/KampungReturn").then((m) => m.KampungReturn), { ssr: false });

export function GameShell() {
  const screen = useGame((s) => s.screen);
  const phase = useGame((s) => s.phase);
  const paused = useGame((s) => s.paused);
  const matchId = useGame((s) => s.matchId);
  const helpOpen = useGame((s) => s.helpOpen);
  const tutorial = useGame((s) => s.setup.kind === "tutorial");
  const sound = useSettings((s) => s.sound);
  const showFps = useSettings((s) => s.showFps);
  const needsNickname = useAccount((s) => s.needsNickname);
  const [hydrated, setHydrated] = useState(false);
  const [ready, setReady] = useState(false);
  // The way back to the village is only ever offered to someone who has been there.
  const [beenToVillage, setBeenToVillage] = useState(false);
  // The village's own screens are fetched once its world stands, behind the loading cover.
  const villageReady = useVillageLoad((s) => s.done);
  if (screen === "kampung" && villageReady && !beenToVillage) setBeenToVillage(true);
  const onReady = useCallback(() => setReady(true), []);
  useKeyboard();

  useEffect(() => {
    void Promise.all([useSettings.persist.rehydrate(), useProgress.persist.rehydrate()]).then(() => {
      useSettings.getState().set({ autoLevel: detectQuality() });
      setHydrated(true);
      // After rehydration, so a saved nickname is not overwritten by stored defaults.
      void startAccount();
      // Invite link: ?game=kelereng&room=CODE
      const params = new URLSearchParams(window.location.search);
      const invite = params.get("room");
      if (!FEATURES.onlineVs && !FEATURES.otherGames) {
        // Online play is hidden for now: invite links open the main menu.
        if (invite) window.history.replaceState(null, "", window.location.pathname);
      } else if (invite) {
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
          {/* The games' own back buttons lead to this same first page. */}
          {(screen === "menu" || (screen === "select" && !FEATURES.otherGames)) && <MainMenu />}
          {screen === "menu" && needsNickname && <NicknamePrompt />}
          {screen === "profile" && <ProfileScreen />}
          {screen === "leaderboard" && <LeaderboardScreen />}
          {screen === "modes" && <ModeScreen />}
          {screen === "challenge" && <ChallengeScreen />}
          {screen === "adventure" && <AdventureScreen />}
          {screen === "hall" && <HallScreen />}
          {screen === "select" && FEATURES.otherGames && <SelectGame />}
          {screen === "character" && <CharacterScreen />}
          {screen === "settings" && <SettingsScreen />}
          {screen === "about" && <AboutScreen />}
          {screen === "setup" && <MatchSetup />}
          {screen === "lobby" && <OnlineLobby />}
          {screen === "room" && <WaitingRoom />}
          {screen === "petak" && <PetakHud />}
          {screen === "parok" && <ParokScreen />}
          {screen === "kampung" && (
            <>
              {villageReady && <KampungScreen />}
              <VillageLoading />
              <LandscapeGate />
            </>
          )}
          {screen === "game" && (
            <>
              <Hud />
              {tutorial && <Tutorial />}
              {phase === "over" && !tutorial && <GameOver />}
              {helpOpen && !paused && <HelpModal />}
              {paused && <PauseMenu />}
              <RotateHint key={matchId} />
            </>
          )}
          {beenToVillage && <KampungReturn />}
          {showFps && <FpsCounter />}
        </>
      )}

      <LoadingScreen done={ready} />
    </main>
  );
}
