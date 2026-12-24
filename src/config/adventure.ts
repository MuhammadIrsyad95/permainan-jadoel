/** Petualangan: five fields, from easiest to hardest. */
import type { StageId } from "./stages";

export interface Level {
  stage: Exclude<StageId, "halaman">;
  story: string;
  /** What makes this ground different. */
  features: readonly string[];
  goal: number;
  shots: number;
  /** A shooter left inside the circle costs one extra shot. */
  insidePenalty?: boolean;
  /** 0–1: how far into the dusk this place is played. */
  dusk: number;
}

export const LEVELS: readonly Level[] = [
  {
    stage: "guci",
    story: "Di dekat guci tua milik Nenek. Tanahnya rata dan licin, cocok untuk pemanasan.",
    features: ["Tanah rata", "Lingkaran kecil", "6 kelereng"],
    goal: 5,
    shots: 10,
    dusk: 0,
  },
  {
    stage: "sikumbang",
    story: "Akar pohon melintang di dalam lingkaran. Lewati celahnya atau pantulkan.",
    features: ["Akar sebagai penghalang", "Tanah agak seret"],
    goal: 7,
    shots: 9,
    dusk: 0.15,
  },
  {
    stage: "rambuti",
    story: "Di bawah pohon rambutan, garisnya segitiga dan tanahnya miring.",
    features: ["Arena segitiga", "Tanah miring ke kanan", "Tonjolan akar"],
    goal: 10,
    shots: 7,
    dusk: 0.3,
  },
  {
    stage: "tanahlapang",
    story: "Lapangan luas berangin. Sasaran jauh dari garis dan pasir memperlambat gacoan.",
    features: ["Lingkaran besar", "Tiga petak pasir", "Kelereng emas 5 poin"],
    goal: 11,
    shots: 9,
    dusk: 0.5,
  },
  {
    stage: "lapau",
    story: "Ujian terakhir di depan lapau Omde, menjelang Magrib.",
    features: ["Kaleng dan kaki bangku", "Semen licin dan pasir", "Gacoan tertinggal = denda 1 sentilan"],
    goal: 12,
    shots: 9,
    insidePenalty: true,
    dusk: 0.85,
  },
];

export const levelIndex = (stage: StageId) => LEVELS.findIndex((l) => l.stage === stage);

/** 1–3 stars from the shots still unused when the goal is reached. */
export const levelStars = (shotsLeft: number) => (shotsLeft >= 5 ? 3 : shotsLeft >= 3 ? 2 : 1);
