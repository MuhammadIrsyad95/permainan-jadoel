import { create } from "zustand";
import { createMatch, resolveTurn, type MatchMode, type MatchState, type ShotOutcome } from "@/game/marble/rules";
import type { KelerengMatchMessage } from "@/shared/protocol";
import { useSettings } from "./settings";

export type Screen = "menu" | "select" | "character" | "settings" | "about" | "setup" | "game" | "lobby" | "room" | "petak" | "profile" | "leaderboard";
/** aim: waiting for a shot · rolling: marbles in motion · over: results */
export type Phase = "aim" | "rolling" | "over";

/** Set while the match on screen is run by the server. */
export interface OnlineSeat {
  seat: number;
  names: [string, string];
  forfeitBy: number | null;
}

interface GameState {
  online: OnlineSeat | null;
  applyOnlineMatch: (message: KelerengMatchMessage, seat: { seat: number; names: [string, string] }, fresh: boolean) => void;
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
  online: null,
  screen: "menu",
  phase: "aim",
  paused: false,
  topView: false,
  match: createMatch("solo", () => 0.5),
  matchId: 0,
  toast: null,
  newRecord: false,

  go: (screen) =>
    set(screen === "game" ? { screen, paused: false } : { screen, paused: false, toast: null, online: null }),

  applyOnlineMatch: (message, seat, fresh) => {
    const before = get();
    // The server repeats the last note on reconnect; only announce changes.
    const changed = fresh || message.note !== before.toast?.text || message.match.shotsTaken !== before.match.shotsTaken;
    set({
      screen: "game",
      online: { ...seat, forfeitBy: message.forfeitBy },
      match: message.match,
      phase: message.phase,
      matchId: fresh ? before.matchId + 1 : before.matchId,
      paused: fresh ? false : before.paused,
      newRecord: false,
      toast: message.note && changed ? { id: ++toastId, text: message.note } : before.toast,
    });
  },

  startMatch: (mode) =>
    set((s) => ({
      online: null,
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
