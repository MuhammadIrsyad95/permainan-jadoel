/** Campaign progress, kept on this device with the other saved settings. */
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { LEVELS } from "@/config/adventure";
import { OPPONENTS, type OpponentId } from "@/config/opponents";

interface ProgressState {
  /** Champions beaten, in order: 0–10. */
  beaten: number;
  /** Rudi Kaluang beaten on Impossible. */
  impossible: boolean;
  /** Best stars per adventure level; 0 means not completed. */
  stars: number[];
  tutorialDone: boolean;
  beatOpponent: (id: OpponentId, impossible: boolean) => void;
  completeLevel: (level: number, stars: number) => void;
  finishTutorial: () => void;
}

export const useProgress = create<ProgressState>()(
  persist(
    (set) => ({
      beaten: 0,
      impossible: false,
      stars: LEVELS.map(() => 0),
      tutorialDone: false,
      beatOpponent: (id, impossible) =>
        set((s) => {
          const index = OPPONENTS.findIndex((o) => o.id === id);
          if (impossible) return { impossible: true };
          return { beaten: Math.max(s.beaten, index + 1) };
        }),
      completeLevel: (level, stars) => set((s) => ({ stars: s.stars.map((v, i) => (i === level ? Math.max(v, stars) : v)) })),
      finishTutorial: () => set({ tutorialDone: true }),
    }),
    {
      name: "permainan-jadoel:progress:v1",
      skipHydration: true,
      version: 1,
      // Darian and Dalan joined before Da Ki Katuntang: keep earlier victories where they were.
      migrate: (saved, version) => {
        const state = saved as ProgressState;
        return version < 1 && state.beaten >= 7 ? { ...state, beaten: state.beaten + 2 } : state;
      },
    },
  ),
);

export const opponentUnlocked = (beaten: number, index: number) => index <= beaten;
export const levelUnlocked = (stars: readonly number[], index: number) => index === 0 || stars[index - 1] > 0;
