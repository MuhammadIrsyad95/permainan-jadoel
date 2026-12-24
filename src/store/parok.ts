/** Parok-Parok: what the screen shows and the choices kept on this device. */
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { CharacterLook } from "@/config/character";
import { PAROK, type KolokColor } from "@/config/parok";
import { claimable, type Card } from "@/shared/parok/cards";
import { createParokMatch, finishThrow, stopMatch, thrower, type ParokMatch } from "@/shared/parok/match";
import type { Throw } from "@/shared/parok/physics";

/** aim: waiting for a throw · rolling: from the swing until everything rests */
export type ParokPhase = "aim" | "rolling";

/** Who sits where, fixed for the whole match. */
export interface Seat {
  name: string;
  /** Which character: "sendiri" for the one from the character menu. */
  character: string;
  look: CharacterLook;
  kolok: KolokColor;
}

/** Read by the 3D scene every frame, so dragging does not re-render the page. */
export const parokAim: { aim: number; power: number; pulling: boolean; request: Throw | null } = { aim: 0, power: 0, pulling: false, request: null };

type Choices = Pick<ParokState, "color" | "friends" | "length" | "tutorialSeen" | "paused" | "name" | "character" | "ante">;

interface ParokState {
  color: KolokColor;
  friends: number;
  length: ParokMatch["length"];
  tutorialSeen: boolean;
  /** Kept for this visit only. */
  name: string;
  character: string;
  /** Cards each player stakes per round, as typed: may be out of range until checked. */
  ante: number;
  seats: Seat[];
  match: ParokMatch | null;
  /** Cards just claimed, still on their way to their new owner. */
  won: Card[];
  /** The player is out and chose to watch the others finish. */
  watching: boolean;
  matchId: number;
  phase: ParokPhase;
  paused: boolean;
  set: (patch: Partial<Choices>) => void;
  watch: () => void;
  clearWon: () => void;
  start: (seats: Seat[]) => void;
  /** The human lets go of the pull. */
  throwNow: (shot: Throw) => void;
  rolling: () => void;
  settle: (rest: Parameters<typeof finishThrow>[1]) => void;
  stop: () => void;
  leave: () => void;
}

export const useParok = create<ParokState>()(
  persist(
    (set, get) => ({
      color: "merah",
      friends: 2,
      length: "full",
      tutorialSeen: false,
      name: "",
      character: "sendiri",
      ante: PAROK.ante,
      seats: [],
      match: null,
      won: [],
      watching: false,
      matchId: 0,
      phase: "aim",
      paused: false,
      set: (patch) => set(patch),
      watch: () => set({ watching: true }),
      clearWon: () => set({ won: [] }),
      start: (seats) => {
        parokAim.aim = 0;
        parokAim.request = null;
        set((s) => ({
          seats,
          match: createParokMatch(seats.map((seat) => seat.name), s.length, Math.random, s.ante),
          matchId: s.matchId + 1,
          phase: "aim",
          paused: false,
          won: [],
          watching: false,
        }));
      },
      throwNow: (shot) => {
        const { match, phase, paused } = get();
        if (!match || match.over || paused || phase !== "aim" || match.players[thrower(match)].bot) return;
        parokAim.request = shot;
      },
      rolling: () => set({ phase: "rolling" }),
      settle: (rest) => {
        const { match } = get();
        if (!match) return;
        parokAim.aim = 0;
        parokAim.request = null;
        // One update, so the claimed cards never vanish for a frame.
        set({ match: finishThrow(match, rest, Math.random), won: claimable(rest.cards), phase: "aim" });
      },
      stop: () => set((s) => ({ match: s.match && stopMatch(s.match), phase: "aim", paused: false })),
      leave: () => {
        parokAim.request = null;
        set({ match: null, won: [], phase: "aim", paused: false });
      },
    }),
    {
      name: "permainan-jadoel:parok:v1",
      skipHydration: true,
      partialize: ({ color, friends, length, tutorialSeen, ante }) => ({ color, friends, length, tutorialSeen, ante }),
    },
  ),
);
