/**
 * Parok-Parok, a card-knocking game from Guguak Tinggi, West Sumatra.
 * One scene unit is one metre for distances. Cards and the kolok are drawn about
 * four times life size, with their proportions kept, so they read from the line.
 */
import type { CharacterLook } from "./character";

export const PAROK = {
  startingCards: 100,
  /** Each player's stake at the start of a round, unless chosen otherwise. */
  ante: 10,
  anteChoices: [5, 10, 15, 20, 30],
  /** Rounds in the short game. */
  shortRounds: 3,
  throwDistance: 6,
  /** Where the kolok leaves the right hand: beside the body, a little above the dirt. */
  release: { x: 0.35, y: 0.32 },
  /** The spinning D-shaped shard drifts to the right: change of heading, rad/s. */
  curve: 0.03,
  card: { halfW: 0.13, halfH: 0.18, thickness: 0.006 },
  /** Half size of the marked square, measured to the outer edge of its line. */
  box: { halfX: 0.18, halfZ: 0.24 },
  /** Cards this close count as touching each other or the line. */
  touch: 0.004,
  kolok: { radius: 0.19, halfThickness: 0.04 },
  arenaRadius: 8,
  /** Widest the aim may turn from straight ahead, radians. */
  maxAim: 0.35,
} as const;

export type KolokColor = "merah" | "hijau" | "motif" | "tanah" | "biru" | "belang";

export interface KolokLook {
  label: string;
  base: string;
  dark: string;
  light: string;
  /** Outline of the broken piece. */
  outline: "d" | "lebar" | "genteng" | "runcing";
  pattern?: "motif" | "belang";
}

/** Looks only: every kolok flies, weighs and hits exactly the same. */
export const KOLOK_COLORS: Record<KolokColor, KolokLook> = {
  merah: { label: "Keramik Merah", base: "#a8392a", dark: "#7c2619", light: "#c4594a", outline: "d" },
  hijau: { label: "Keramik Hijau", base: "#2f7d52", dark: "#1d5a39", light: "#4f9c70", outline: "d" },
  motif: { label: "Keramik Motif", base: "#f1ead8", dark: "#1f4e9c", light: "#c9962e", outline: "lebar", pattern: "motif" },
  tanah: { label: "Genteng Tanah", base: "#8a5232", dark: "#5f3820", light: "#a86d45", outline: "genteng" },
  biru: { label: "Porselen Biru", base: "#2b6ca3", dark: "#1a4a75", light: "#5a97c8", outline: "runcing" },
  belang: { label: "Keramik Belang", base: "#e0a526", dark: "#4a2c1a", light: "#f6d37a", outline: "lebar", pattern: "belang" },
};

/** Everyone throws the same way; only the look differs. */
export const PAROK_FRIENDS: readonly { name: string; look: CharacterLook; kolok: KolokColor }[] = [
  { name: "Buyuang", look: { outfit: "kaos", hair: "cepak", hat: "peci", skin: "#c68658" }, kolok: "hijau" },
  { name: "Upiak", look: { outfit: "seragam", hair: "kuncir", hat: "polos", skin: "#f1c29b" }, kolok: "motif" },
  { name: "Ujang", look: { outfit: "pramuka", hair: "poni", hat: "topi", skin: "#9c6440" }, kolok: "tanah" },
  { name: "Sutan", look: { outfit: "kaos", hair: "poni", hat: "polos", skin: "#d99a6c" }, kolok: "biru" },
  // Fills in when the player takes one of the others.
  { name: "Pikri", look: { outfit: "kaos", hair: "cepak", hat: "topi", skin: "#d99a6c" }, kolok: "belang" },
];
