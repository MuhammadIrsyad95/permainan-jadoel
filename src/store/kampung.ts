/** Petualangan Guguak Tinggi: what the screen shows, and the progress kept on this device. */
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { BIKE_HOME, choose, NEW_PROGRESS, restore, SPAWN, talk, type Action, type Change, type Dialog, type NpcId, type Progress } from "@/shared/kampung/missions";
import { LAPAU } from "@/shared/kampung/places";
import { route } from "@/shared/kampung/route";
import type { Point } from "@/shared/kampung/terrain";

/** Read and written every frame, so it stays out of React state. */
export const kampungView = {
  x: SPAWN[0],
  z: SPAWN[1],
  /** Where the camera looks: forward = (sin, cos). */
  yaw: Math.PI,
  /** How high the camera looks down from, and how far back it sits. */
  pitch: 0.36,
  zoom: 1,
  /** Set by the drag layer; the scene notes when, so the camera does not fight the player. */
  dragged: false,
  draggedAt: -9,
  dog: [0, 0] as [number, number],
  jump: false,
  /** Touch: the sprint toggle. */
  run: false,
  riding: false,
  /** Where the bicycle is parked (or being ridden). */
  bike: [BIKE_HOME[0], BIKE_HOME[1]] as [number, number],
  /** Get on or off; set by the button or the F key, handled by the scene. */
  mount: false,
  sitting: false,
  /** Development only: look straight down from this height, to check the layout. */
  drone: 0,
};

export type Near = NpcId | "bench" | null;
export type Panel = "map" | "pause" | null;

interface KampungState {
  progress: Progress;
  position: Point;
  bike: Point;
  dialog: Dialog | null;
  near: Near;
  note: { id: number; text: string } | null;
  panel: Panel;
  /** Off playing marbles or Parok from the village, so the way back is offered. */
  visiting: boolean;
  /** Where the player asked to be led, and the way there. */
  waypoint: Point | null;
  path: Point[] | null;
  setNear: (near: Near) => void;
  interact: () => void;
  answer: (action: Action) => void;
  apply: (change: Change) => void;
  update: (progress: Progress, note?: string) => void;
  savePosition: (at: Point, bike: Point) => void;
  open: (panel: Panel) => void;
  setWaypoint: (at: Point | null) => void;
}

let noteId = 0;

export const useKampung = create<KampungState>()(
  persist(
    (set, get) => ({
      progress: NEW_PROGRESS,
      position: SPAWN,
      bike: BIKE_HOME,
      dialog: null,
      near: null,
      note: null,
      panel: null,
      visiting: false,
      waypoint: null,
      path: null,
      setNear: (near) => set({ near }),
      interact: () => {
        const { near, dialog, progress, panel } = get();
        if (dialog || panel) return;
        if (near === "bench") {
          kampungView.sitting = !kampungView.sitting;
          // Seen from the front, not through the lapau wall.
          if (kampungView.sitting) kampungView.yaw = LAPAU[4] + Math.PI;
        }
        else if (near) set({ dialog: talk(progress, near) });
      },
      answer: (action) => {
        const change = choose(get().progress, action);
        set({ dialog: null });
        get().apply(change);
      },
      apply: ({ progress, note }) => get().update(progress, note),
      update: (progress, note) => set((s) => ({ progress, note: note ? { id: ++noteId, text: note } : s.note })),
      savePosition: (position, bike) => set({ position, bike }),
      open: (panel) => set({ panel, dialog: null }),
      setWaypoint: (waypoint) => set({ waypoint, path: waypoint ? route([kampungView.x, kampungView.z], waypoint) : null }),
    }),
    {
      name: "permainan-jadoel:kampung:v1",
      skipHydration: true,
      partialize: ({ progress, position, bike }) => ({ progress, position, bike }),
      merge: (saved, current) => {
        const s = (saved ?? {}) as Partial<KampungState>;
        return { ...current, position: s.position ?? current.position, bike: s.bike ?? current.bike, progress: restore(s.progress) };
      },
    },
  ),
);
