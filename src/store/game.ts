import { create } from "zustand";
import { createMatch, resolveTurn, type MatchMode, type MatchState, type ShotOutcome } from "@/game/marble/rules";
import { useSettings } from "./settings";

export type Screen = "menu" | "select" | "character" | "settings" | "about" | "setup" | "game";
/** aim: waiting for a shot · rolling: marbles in motion · over: results */
export type Phase = "aim" | "rolling" | "over";

interface GameState {
  screen: Screen;
  phase: Phase;
  paused: boolean;
  topView: boolean;
  match: MatchState;
  /** Increments every new match so the 3D scene can reset itself. */
  matchId: number;
  toast: { id: number; text: string } | null;
  newRecord: boolean;

  go: (screen: Screen) => void;
  startMatch: (mode: MatchMode) => void;
  shotFired: () => void;
  finishShot: (outcome: ShotOutcome) => void;
  setPaused: (paused: boolean) => void;
  toggleView: () => void;
  notify: (text: string) => void;
}

let toastId = 0;

export const useGame = create<GameState>()((set, get) => ({
  screen: "menu",
  phase: "aim",
  paused: false,
  topView: false,
  match: createMatch("solo", () => 0.5),
  matchId: 0,
  toast: null,
  newRecord: false,

  go: (screen) => set({ screen, paused: false, toast: null }),

  startMatch: (mode) =>
    set((s) => ({
      screen: "game",
      phase: "aim",
      paused: false,
      match: createMatch(mode),
      matchId: s.matchId + 1,
      newRecord: false,
      toast: { id: ++toastId, text: mode === "solo" ? "Keluarkan kelereng dari lingkaran!" : "Giliranmu duluan!" },
    })),

  shotFired: () => set({ phase: "rolling", toast: null }),

  finishShot: (outcome) => {
    const before = get().match;
    const { state, gained, goAgain } = resolveTurn(before, outcome);
    const bot = before.mode === "versus" && before.turn === 1;
    const who = bot ? "Udin" : "Kamu";

    let text: string;
    if (gained > 0) {
      text = `${who} dapat +${gained} poin!`;
      if (goAgain) text += " Sentil lagi!";
      else if (outcome.shooterStayedInside && state.targets.length > 0) text += " Tapi gacoan tertinggal di lingkaran.";
    } else {
      text = bot ? "Udin meleset!" : "Belum kena. Coba lagi!";
    }

    let newRecord = false;
    if (state.over && state.mode === "solo" && state.players[0].score > useSettings.getState().bestSolo) {
      newRecord = true;
      useSettings.getState().set({ bestSolo: state.players[0].score });
    }

    set({ match: state, phase: state.over ? "over" : "aim", newRecord, toast: { id: ++toastId, text } });
  },

  setPaused: (paused) => set({ paused }),
  toggleView: () => set((s) => ({ topView: !s.topView })),
  notify: (text) => set({ toast: { id: ++toastId, text } }),
}));
