/** INYIAK HARIMAU (the Guguak Tinggi village): what the screen shows, and the progress kept on this device. */
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { PEACE, offend, FINE, type Button, type Trouble } from "@/shared/kampung/combat";
import type { Motored, VehicleKind } from "@/shared/kampung/vehicles";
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
  pitch: 0.24,
  zoom: 1,
  /** Set by the drag layer; the scene notes when, so the camera does not fight the player. */
  dragged: false,
  draggedAt: -9,
  dog: [0, 0] as [number, number],
  jump: false,
  /** Space or the jump button is down: gathering strength for a leap. */
  jumpHeld: false,
  /** Asked for and taken by the scene: an air dash, a ground smash, waking or resting the tiger. */
  dash: false,
  smash: false,
  surge: false,
  /** For the screen: whether the tiger is awake, and how much strength it has left, 0..1. */
  tiger: false,
  energy: 1,
  /** Touch: the glide toggle. */
  glide: false,
  /** For the screen: gathering 0..1, height above the land, and whether gliding. */
  charge: 0,
  lift: 0,
  gliding: false,
  /** Touch: the sprint toggle. */
  run: false,
  riding: false,
  /** Where the bicycle is parked (or being ridden). */
  bike: [BIKE_HOME[0], BIKE_HOME[1]] as [number, number],
  /** A punch or kick asked for, taken by the scene. */
  attack: null as Button | null,
  /** Which way the player faces and how fast they go, for those who must get clear. */
  heading: Math.PI,
  speed: 0,
  /** Set for a moment when a kick lands, for the ball. */
  kicked: false,
  /** 0..1, spent by sprinting. */
  stamina: 1,
  /** What is being ridden when `riding`, and where the others stand: [x, z, heading]. */
  vehicle: "sepeda" as VehicleKind,
  parked: { motor: [0, 0, 0], matic: [0, 0, 0], mobil: [0, 0, 0] } as Record<Motored, [number, number, number]>,
  /** E was pressed with nobody to talk to: pick up or throw. */
  use: false,
  holding: false,
  canPick: false,
  canPickShown: false,
  horn: false,
  /** Get on or off; set by the button or the F key, handled by the scene. */
  mount: false,
  sitting: false,
  /** A phone held upright: the world waits until it is turned. */
  turned: false,
  /** Asked for and taken by the scene: the Raja Harimau finisher. */
  ultimate: false,
  /** Asked for and taken by the scene: the Raja Harimau finisher. */
  ultimate: false,
  /** Touch: the guard button is held. */
  guard: false,
  /** Asked for and taken by the scene. */
  dodge: false,
  /** For the screen: the hero's health, 0..100, and the foe close by. */
  hp: 100,
  foe: null as string | null,
  /** Where the nearest foe still standing is, however far. */
  prey: null as [number, number] | null,
  /** Development only: look straight down from this height, to check the layout. */
  drone: 0,
  /** Development only: a fixed camera for comparing with a street photograph. Heading in compass degrees. */
  photo: null as null | { x: number; z: number; heading: number; pitch: number },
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
  /** How cross the village is after rough behaviour; forgotten on leaving. */
  trouble: Trouble;
  /** A grown-up was hit. Returns true when the player is to be taken home. */
  misbehaved: () => boolean;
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
      trouble: PEACE,
      misbehaved: () => {
        const trouble = offend(get().trouble);
        const taken = trouble.level === 3;
        const said = [
          "Hei! Jangan main pukul. Itu orang, bukan karung.",
          "Warga kesal. Mereka tidak mau diajak bicara dulu.",
          `Datuak menegurmu dan mengantarmu ke masjid. Denda ${FINE} koin.`,
        ][trouble.level - 1];
        const { progress } = get();
        set({ trouble: taken ? PEACE : trouble, dialog: null });
        get().update(taken ? { ...progress, coins: Math.max(0, progress.coins - FINE) } : progress, said);
        return taken;
      },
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
        else if (near && get().trouble.level >= 2) {
          set({ dialog: { name: "Warga", text: "Tenangkan dirimu dulu. Nanti saja bicaranya.", options: [{ label: "Maaf", action: "close" }] } });
        } else if (near) set({ dialog: talk(progress, near) });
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
