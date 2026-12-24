/** The ten kampung champions, in the order they must be beaten. */
import type { CharacterLook } from "./character";
import type { ShooterId } from "./marbles";

/** How one champion plays. Every value limits skill; none changes the physics. */
export interface AiProfile {
  /** Shots imagined before choosing. More means better reading of the field. */
  candidates: number;
  /** Share of those that explore bounces, combinations and wide angles (0–1). */
  bank: number;
  /** Standard deviation of the aiming hand, in radians. */
  aimError: number;
  /** Standard deviation of the flick strength (power is 0–1). */
  powerError: number;
  /** Chance of a careless shot. */
  lapse: number;
  /** Extra trials with a shaky hand, to prefer shots that forgive small mistakes. */
  caution: number;
  /** How much it cares about what it leaves behind for you (0–1). */
  strategy: number;
  /** How far around the circle it is willing to walk for a better angle, radians. */
  roam: number;
}

export type OpponentId = "pikri" | "rizkan" | "fahmi" | "hamdi" | "daar" | "daim" | "darian" | "dalan" | "dakikatuntang" | "rudikaluang";

export interface Opponent {
  id: OpponentId;
  name: string;
  title: string;
  style: string;
  look: CharacterLook;
  /** Body height compared with a child. */
  height: number;
  shooter: ShooterId;
  ai: AiProfile;
  /** 1–5, only for the challenge screen. */
  skills: { bidikan: number; tenaga: number; pantulan: number; strategi: number; ketenangan: number };
}

export const OPPONENTS: readonly Opponent[] = [
  {
    id: "pikri",
    name: "Pikri",
    title: "Jagoan Gang Sebelah",
    style: "Menyentil cepat tanpa banyak pikir. Sering terlalu keras.",
    look: { outfit: "kaos", hair: "cepak", hat: "topi", skin: "#d99a6c" },
    height: 0.95,
    shooter: "bening",
    ai: { candidates: 5, bank: 0, aimError: 0.098, powerError: 0.2, lapse: 0.26, caution: 0, strategy: 0, roam: 0.5 },
    skills: { bidikan: 2, tenaga: 1, pantulan: 1, strategi: 1, ketenangan: 1 },
  },
  {
    id: "rizkan",
    name: "Rizkan",
    title: "Si Tukang Gebrak",
    style: "Gacoan jumbonya berat. Suka hantam keras ke tengah.",
    look: { outfit: "seragam", hair: "poni", hat: "polos", skin: "#c68658" },
    height: 1,
    shooter: "jumbo",
    ai: { candidates: 6, bank: 0, aimError: 0.09, powerError: 0.185, lapse: 0.23, caution: 0, strategy: 0, roam: 0.9 },
    skills: { bidikan: 2, tenaga: 2, pantulan: 1, strategi: 1, ketenangan: 2 },
  },
  {
    id: "fahmi",
    name: "Fahmi",
    title: "Penembak Jitu Surau",
    style: "Bidikannya rapi, tapi tenaganya belum selalu pas.",
    look: { outfit: "kaos", hair: "cepak", hat: "peci", skin: "#d99a6c" },
    height: 1.02,
    shooter: "bening",
    ai: { candidates: 22, bank: 0.1, aimError: 0.03, powerError: 0.074, lapse: 0.07, caution: 0, strategy: 0.2, roam: 1.4 },
    skills: { bidikan: 3, tenaga: 2, pantulan: 2, strategi: 2, ketenangan: 2 },
  },
  {
    id: "hamdi",
    name: "Hamdi",
    title: "Ahli Pantulan",
    style: "Pintar memanfaatkan batu, akar, dan tabrakan beruntun.",
    look: { outfit: "pramuka", hair: "cepak", hat: "polos", skin: "#c68658" },
    height: 1.05,
    shooter: "susu",
    ai: { candidates: 30, bank: 0.45, aimError: 0.026, powerError: 0.066, lapse: 0.06, caution: 1, strategy: 0.3, roam: 2.2 },
    skills: { bidikan: 3, tenaga: 3, pantulan: 4, strategi: 2, ketenangan: 3 },
  },
  {
    id: "daar",
    name: "Da Ar",
    title: "Abang Sabar",
    style: "Membaca posisi dengan tenang dan tidak memberi sasaran empuk.",
    look: { outfit: "kaos", hair: "poni", hat: "peci", skin: "#9c6440" },
    height: 1.16,
    shooter: "susu",
    ai: { candidates: 40, bank: 0.25, aimError: 0.022, powerError: 0.06, lapse: 0.05, caution: 2, strategy: 0.75, roam: 3.2 },
    skills: { bidikan: 4, tenaga: 3, pantulan: 3, strategi: 4, ketenangan: 4 },
  },
  {
    id: "daim",
    name: "Da Im",
    title: "Si Tangan Halus",
    style: "Tenaga sentilannya terukur. Gacoan kecil, lari jauh.",
    look: { outfit: "seragam", hair: "cepak", hat: "topi", skin: "#c68658" },
    height: 1.18,
    shooter: "matakucing",
    ai: { candidates: 60, bank: 0.3, aimError: 0.015, powerError: 0.035, lapse: 0.035, caution: 3, strategy: 0.75, roam: 3.2 },
    skills: { bidikan: 4, tenaga: 5, pantulan: 4, strategi: 4, ketenangan: 4 },
  },
  {
    id: "darian",
    name: "Darian",
    title: "Sesepuh Kelereng",
    style: "Puluhan tahun main. Jarang salah, tahu kapan bertahan.",
    look: { outfit: "pramuka", hair: "poni", hat: "peci", skin: "#9c6440" },
    height: 1.22,
    shooter: "bening",
    ai: { candidates: 85, bank: 0.35, aimError: 0.0095, powerError: 0.024, lapse: 0.02, caution: 4, strategy: 0.9, roam: 3.2 },
    skills: { bidikan: 5, tenaga: 4, pantulan: 4, strategi: 5, ketenangan: 5 },
  },
  {
    id: "dalan",
    name: "Dalan",
    title: "Sesepuh Kelereng",
    style: "Puluhan tahun main. Jarang salah, tahu kapan bertahan.",
    look: { outfit: "pramuka", hair: "poni", hat: "peci", skin: "#9c6440" },
    height: 1.22,
    shooter: "bening",
    ai: { candidates: 85, bank: 0.35, aimError: 0.0095, powerError: 0.024, lapse: 0.02, caution: 4, strategy: 0.9, roam: 3.2 },
    skills: { bidikan: 5, tenaga: 4, pantulan: 4, strategi: 5, ketenangan: 5 },
  },
  {
    id: "dakikatuntang",
    name: "Da Ki Katuntang",
    title: "Sesepuh Kelereng",
    style: "Puluhan tahun main. Jarang salah, tahu kapan bertahan.",
    look: { outfit: "pramuka", hair: "poni", hat: "peci", skin: "#9c6440" },
    height: 1.22,
    shooter: "bening",
    ai: { candidates: 85, bank: 0.35, aimError: 0.0095, powerError: 0.024, lapse: 0.02, caution: 4, strategy: 0.9, roam: 3.2 },
    skills: { bidikan: 5, tenaga: 4, pantulan: 4, strategi: 5, ketenangan: 5 },
  },
  {
    id: "rudikaluang",
    name: "Rudi Kaluang",
    title: "Raja Kelereng dari Kaluang",
    style: "Unggul di segala hal: bidikan, tenaga, pantulan, dan siasat.",
    look: { outfit: "rudi", hair: "cepak", hat: "destar", skin: "#6b4128" },
    height: 1.25,
    shooter: "bening",
    ai: { candidates: 110, bank: 0.4, aimError: 0.0055, powerError: 0.015, lapse: 0.008, caution: 5, strategy: 1, roam: 3.2 },
    skills: { bidikan: 5, tenaga: 5, pantulan: 5, strategi: 5, ketenangan: 5 },
  },
];

export const FINAL_BOSS = OPPONENTS[OPPONENTS.length - 1];

/** Rudi Kaluang at full concentration: the same rules and physics, almost no mistakes. */
export const IMPOSSIBLE_AI: AiProfile = {
  candidates: 170,
  bank: 0.45,
  aimError: 0.0018,
  powerError: 0.005,
  lapse: 0,
  caution: 6,
  strategy: 1,
  roam: Math.PI,
};

export const getOpponent = (id: OpponentId) => OPPONENTS.find((o) => o.id === id) ?? OPPONENTS[0];
