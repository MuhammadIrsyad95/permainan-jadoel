export type QualityLevel = "low" | "medium" | "high";
export type QualityChoice = "auto" | QualityLevel;

export interface QualityPreset {
  /** Upper bound for the device pixel ratio. */
  dpr: number;
  shadows: boolean;
  shadowMapSize: number;
  /** Instanced decoration counts. */
  grass: number;
  pebbles: number;
  /** Chickens, kite, spectators, drifting leaves. */
  ambientLife: boolean;
}

export const QUALITY_PRESETS: Record<QualityLevel, QualityPreset> = {
  low: { dpr: 1, shadows: false, shadowMapSize: 512, grass: 250, pebbles: 60, ambientLife: false },
  medium: { dpr: 1.5, shadows: true, shadowMapSize: 1024, grass: 700, pebbles: 140, ambientLife: true },
  high: { dpr: 2, shadows: true, shadowMapSize: 2048, grass: 1500, pebbles: 260, ambientLife: true },
};

export const QUALITY_LABELS: Record<QualityChoice, string> = {
  auto: "OTOMATIS",
  low: "RENDAH",
  medium: "SEDANG",
  high: "TINGGI",
};
