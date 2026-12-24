import { create } from "zustand";
import { LEVELS, levelStars } from "@/config/adventure";
import { winnerOf, type MatchState, type TurnResult } from "@/game/marble/rules";
import { newMatch, rivalOf, skipTurn, type GameSetup, type Move } from "@/shared/kelereng/setup";
import type { KelerengMatchMessage } from "@/shared/protocol";
import { useProgress } from "./progress";
import { useSettings } from "./settings";

export type Screen =
  | "menu"
  | "modes"
  | "challenge"
  | "adventure"
  | "vs"
  | "hall"
  | "select"
  | "character"
  | "settings"
  | "about"
  | "setup"
  | "game"
  | "lobby"
  | "room"
  | "petak"
  | "parok"
  | "kampung"
  | "profile"
  | "leaderboard";
/** aim: waiting for a shot · rolling: marbles in motion · over: results */
export type Phase = "aim" | "rolling" | "over";

/** Total aiming time a player has in a versus match before Magrib. */
export const MATCH_CLOCK_MS = 4 * 60 * 1000;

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
  /** What is being played; also decides which setup screen is shown. */
  setup: GameSetup;
  seed: number;
  rivalName: string;
  /** Started with a seed from the server: a win can enter the Hall of Fame. */
  ranked: boolean;
  /** The player's moves, sent for Hall of Fame validation. */
  moves: Move[];
  /** Where to go once the tutorial ends. */
  afterTutorial: GameSetup | null;
  /** Increments every new match so the 3D scene can reset itself. */
  matchId: number;
  toast: { id: number; text: string } | null;
  newRecord: boolean;
  helpOpen: boolean;

  go: (screen: Screen) => void;
  /** Opens the screen where the player picks a marble before playing. */
  prepare: (setup: GameSetup) => void;
  startMatch: (setup?: GameSetup, seed?: number) => void;
  shotFired: (move?: Move) => void;
  finishShot: (result: TurnResult) => void;
  timeOut: () => void;
  setPaused: (paused: boolean) => void;
  setHelp: (open: boolean) => void;
  toggleView: () => void;
  notify: (text: string) => void;
}

let toastId = 0;
const toastOf = (text: string) => ({ id: ++toastId, text });
const randomSeed = () => Math.floor(Math.random() * 0xffffffff);
const PRACTICE: GameSetup = { kind: "latihan", versus: false };

function greeting(setup: GameSetup, rival: string) {
  if (setup.kind === "petualangan") return `Kumpulkan ${LEVELS[setup.level].goal} poin!`;
  if (setup.kind === "tantangan") return `Lawan ${rival}. Giliranmu duluan!`;
  if (setup.kind === "tutorial") return "Ayo belajar menyentil!";
  return setup.versus ? "Giliranmu duluan!" : "Keluarkan kelereng dari lingkaran!";
}

export const useGame = create<GameState>()((set, get) => {
  /** Applies a turn's result, announces it and saves progress when the match ends. */
  function apply(result: TurnResult, stayedOutside: string | null) {
    const { match: before, setup, rivalName } = get();
    const { state, gained, goAgain } = result;
    const bot = before.mode === "versus" && before.turn === 1;
    const who = bot ? rivalName : "Kamu";

    let text: string;
    if (stayedOutside) text = stayedOutside;
    else if (gained > 0) {
      text = `${who} dapat +${gained} poin!`;
      if (goAgain) text += " Sentil lagi!";
      else if (state.targets.length > 0 && !state.over) text += " Tapi gacoan tertinggal di lingkaran.";
    } else {
      text = bot ? `${rivalName} meleset!` : "Belum kena. Coba lagi!";
    }

    let newRecord = false;
    if (state.over) {
      const progress = useProgress.getState();
      const mine = state.players[0];
      if (setup.kind === "tantangan" && winnerOf(state) === 0) progress.beatOpponent(setup.opponent, setup.impossible);
      if (setup.kind === "petualangan" && mine.score >= LEVELS[setup.level].goal) {
        progress.completeLevel(setup.level, levelStars(mine.shotsLeft));
      }
      if (setup.kind === "latihan" && state.mode === "solo" && mine.score > useSettings.getState().bestSolo) {
        newRecord = true;
        useSettings.getState().set({ bestSolo: mine.score });
      }
    }

    set({ match: state, phase: state.over ? "over" : "aim", newRecord, toast: toastOf(text) });
  }

  return {
    online: null,
    screen: "menu",
    phase: "aim",
    paused: false,
    topView: false,
    match: newMatch(PRACTICE, 1),
    setup: PRACTICE,
    seed: 1,
    rivalName: "",
    ranked: false,
    moves: [],
    afterTutorial: null,
    matchId: 0,
    toast: null,
    newRecord: false,
    helpOpen: false,

    go: (screen) =>
      set(
        screen === "game"
          ? { screen, paused: false, helpOpen: false }
          : { screen, paused: false, helpOpen: false, toast: null, online: null },
      ),

    prepare: (setup) => {
      get().go("setup");
      set({ setup });
    },

    applyOnlineMatch: (message, seat, fresh) => {
      const before = get();
      // The server repeats the last note on reconnect; only announce changes.
      const changed = fresh || message.note !== before.toast?.text || message.match.shotsTaken !== before.match.shotsTaken;
      set({
        screen: "game",
        setup: { kind: "latihan", versus: true },
        online: { ...seat, forfeitBy: message.forfeitBy },
        match: message.match,
        phase: message.phase,
        matchId: fresh ? before.matchId + 1 : before.matchId,
        paused: fresh ? false : before.paused,
        newRecord: false,
        toast: message.note && changed ? toastOf(message.note) : before.toast,
      });
    },

    startMatch: (next, seed) => {
      const before = get();
      const setup = next ?? before.setup;
      const rival = rivalOf(setup, useSettings.getState().shooter);
      const rivalName = rival?.name ?? "";
      const used = seed ?? randomSeed();
      set({
        online: null,
        screen: "game",
        phase: "aim",
        paused: false,
        helpOpen: false,
        topView: false,
        setup,
        seed: used,
        ranked: seed !== undefined,
        moves: [],
        rivalName,
        match: newMatch(setup, used),
        matchId: before.matchId + 1,
        newRecord: false,
        toast: toastOf(greeting(setup, rivalName)),
      });
    },

    shotFired: (move) =>
      set((s) => ({ phase: "rolling", toast: null, moves: move === undefined ? s.moves : [...s.moves, move] })),

    finishShot: (result) => apply(result, null),

    timeOut: () => {
      set((s) => ({ moves: [...s.moves, null] }));
      apply(skipTurn(get().match), "Sudah Magrib! Waktumu habis, giliran hangus.");
    },

    setPaused: (paused) => set({ paused }),
    setHelp: (helpOpen) => set({ helpOpen }),
    toggleView: () => set((s) => ({ topView: !s.topView })),
    notify: (text) => set({ toast: toastOf(text) }),
  };
});
