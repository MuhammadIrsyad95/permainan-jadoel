export type ShooterId = "bening" | "jumbo" | "matakucing" | "susu";

export interface MarbleLook {
  base: string;
  swirl: string;
  accent: string;
}

export interface ShooterSpec {
  id: ShooterId;
  name: string;
  blurb: string;
  radius: number;
  density: number;
  maxSpeed: number;
  look: MarbleLook;
  /** 1–5, only for the selection screen. */
  stats: { tenaga: number; berat: number; lincah: number };
}

export const SHOOTERS: readonly ShooterSpec[] = [
  {
    id: "bening",
    name: "Si Bening",
    blurb: "Seimbang dan mudah dikendalikan.",
    radius: 0.2,
    density: 2.5,
    maxSpeed: 12.5,
    look: { base: "#4fd1ff", swirl: "#ffffff", accent: "#1565c0" },
    stats: { tenaga: 3, berat: 3, lincah: 3 },
  },
  {
    id: "jumbo",
    name: "Gacoan Jumbo",
    blurb: "Besar dan berat. Tabrakannya paling mantap.",
    radius: 0.26,
    density: 3,
    maxSpeed: 10.5,
    look: { base: "#e53935", swirl: "#ffd54f", accent: "#7f1d1d" },
    stats: { tenaga: 2, berat: 5, lincah: 2 },
  },
  {
    id: "matakucing",
    name: "Mata Kucing",
    blurb: "Kecil dan gesit. Melesat paling jauh.",
    radius: 0.17,
    density: 2.3,
    maxSpeed: 14.5,
    look: { base: "#43a047", swirl: "#ffee58", accent: "#0b3d0b" },
    stats: { tenaga: 5, berat: 2, lincah: 5 },
  },
  {
    id: "susu",
    name: "Kelereng Susu",
    blurb: "Sedikit berat, gelindingannya tenang.",
    radius: 0.21,
    density: 2.9,
    maxSpeed: 11.5,
    look: { base: "#f5f0e6", swirl: "#ff7043", accent: "#8d6e63" },
    stats: { tenaga: 3, berat: 4, lincah: 2 },
  },
];

export const TARGET_LOOKS: readonly MarbleLook[] = [
  { base: "#26c6da", swirl: "#e0f7fa", accent: "#006064" },
  { base: "#66bb6a", swirl: "#f1f8e9", accent: "#1b5e20" },
  { base: "#ab47bc", swirl: "#f8bbd0", accent: "#4a148c" },
  { base: "#ef5350", swirl: "#fff3e0", accent: "#8e0000" },
  { base: "#42a5f5", swirl: "#e3f2fd", accent: "#0d47a1" },
  { base: "#ff8a65", swirl: "#fffde7", accent: "#bf360c" },
];

export const GOLD_LOOK: MarbleLook = { base: "#ffb300", swirl: "#fff8e1", accent: "#8a5a00" };

export function getShooter(id: ShooterId): ShooterSpec {
  return SHOOTERS.find((s) => s.id === id) ?? SHOOTERS[0];
}
