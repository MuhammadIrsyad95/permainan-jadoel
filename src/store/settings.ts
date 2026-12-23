import { create } from "zustand";
import { persist } from "zustand/middleware";
import { DEFAULT_LOOK, type CharacterLook } from "@/config/character";
import type { ShooterId } from "@/config/marbles";
import type { QualityChoice, QualityLevel } from "@/config/quality";

interface SettingsState {
  quality: QualityChoice;
  /** Level used while `quality` is "auto"; adjusted from measured frame rate. */
  autoLevel: QualityLevel;
  sound: boolean;
  showFps: boolean;
  shooter: ShooterId;
  look: CharacterLook;
  bestSolo: number;
  /** Guest name shown to other players. */
  playerName: string;
  set: (patch: Partial<Omit<SettingsState, "set">>) => void;
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      quality: "auto",
      autoLevel: "medium",
      sound: true,
      showFps: false,
      shooter: "bening",
      look: DEFAULT_LOOK,
      bestSolo: 0,
      playerName: "",
      set: (patch) => set(patch),
    }),
    // Rehydrated by the client shell, so server and first client render match.
    { name: "permainan-jadoel:v1", skipHydration: true },
  ),
);

export function useQualityLevel(): QualityLevel {
  return useSettings((s) => (s.quality === "auto" ? s.autoLevel : s.quality));
}
