"use client";

import { useEffect } from "react";
import { cancelCharge, controls, releaseCharge, startCharge } from "@/game/controls/controlState";
import { canHumanShoot } from "@/game/controls/usePointerAim";
import { unlockAudio } from "@/lib/audio";
import { beginMatch } from "@/lib/begin";
import { useGame } from "@/store/game";
import { sendTag } from "@/net/session";
import { useFullscreen } from "./useDevice";

const GAME_KEYS = ["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"];

export function useKeyboard() {
  const { toggle: toggleFullscreen } = useFullscreen();

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.code === "KeyF" && !event.repeat) void toggleFullscreen();

      const game = useGame.getState();
      if (game.screen !== "game" && game.screen !== "petak") return;
      unlockAudio();
      if (GAME_KEYS.includes(event.code)) event.preventDefault();

      if ((event.code === "Escape" || event.code === "KeyP") && !event.repeat) {
        if (controls.charging) cancelCharge();
        else if (game.phase !== "over") game.setPaused(!game.paused);
        return;
      }
      if (game.screen === "petak") {
        if ((event.code === "Space" || event.code === "KeyE") && !event.repeat) sendTag();
        controls.keys.add(event.code);
        return;
      }
      if (event.code === "KeyR" && !event.repeat && !game.online && (game.paused || game.phase === "over")) {
        void beginMatch(game.setup);
        return;
      }
      if (event.code === "KeyH" && !event.repeat) game.setHelp(!game.helpOpen);
      if (event.code === "KeyC" && !event.repeat) game.toggleView();
      if (event.code === "Space") {
        if (!event.repeat && canHumanShoot()) startCharge();
        return;
      }
      controls.keys.add(event.code);
    };

    const up = (event: KeyboardEvent) => {
      controls.keys.delete(event.code);
      if (event.code === "Space") releaseCharge();
    };
    const blur = () => controls.keys.clear();

    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }, [toggleFullscreen]);
}
