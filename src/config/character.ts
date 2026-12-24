/** "rudi" and the "destar" headcloth belong to Rudi Kaluang and cannot be picked by players. */
export type OutfitId = "seragam" | "kaos" | "pramuka" | "rudi";
export type HairId = "cepak" | "kuncir" | "poni";
export type HatId = "polos" | "peci" | "topi" | "destar";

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
  rudi: { label: "Baju Silat", shirt: "#1f1b24", bottom: "#1f1b24", trim: "#e0a526" },
};

export const HAIRS: Record<HairId, string> = { cepak: "Cepak", kuncir: "Kuncir Dua", poni: "Poni" };
export const HATS: Record<HatId, string> = { polos: "Tanpa Topi", peci: "Peci", topi: "Topi", destar: "Destar" };
/** What the character screen offers. */
export const PLAYER_OUTFITS: readonly OutfitId[] = ["seragam", "kaos", "pramuka"];
export const PLAYER_HATS: readonly HatId[] = ["polos", "peci", "topi"];
export const SKINS = ["#f1c29b", "#d99a6c", "#c68658", "#9c6440"] as const;
