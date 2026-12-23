export type OutfitId = "seragam" | "kaos" | "pramuka";
export type HairId = "cepak" | "kuncir" | "poni";
export type HatId = "polos" | "peci" | "topi";

export interface CharacterLook {
  outfit: OutfitId;
  hair: HairId;
  hat: HatId;
  skin: string;
}

export const DEFAULT_LOOK: CharacterLook = { outfit: "seragam", hair: "cepak", hat: "polos", skin: "#d99a6c" };
export const BOT_LOOK: CharacterLook = { outfit: "kaos", hair: "poni", hat: "topi", skin: "#c68658" };

export const OUTFITS: Record<OutfitId, { label: string; shirt: string; bottom: string; trim: string }> = {
  seragam: { label: "Seragam SD", shirt: "#fafafa", bottom: "#c62828", trim: "#c62828" },
  kaos: { label: "Kaos Main", shirt: "#fbc02d", bottom: "#1565c0", trim: "#e65100" },
  pramuka: { label: "Pramuka", shirt: "#b58a5a", bottom: "#5d4037", trim: "#d32f2f" },
};

export const HAIRS: Record<HairId, string> = { cepak: "Cepak", kuncir: "Kuncir Dua", poni: "Poni" };
export const HATS: Record<HatId, string> = { polos: "Tanpa Topi", peci: "Peci", topi: "Topi" };
export const SKINS = ["#f1c29b", "#d99a6c", "#c68658", "#9c6440"] as const;
