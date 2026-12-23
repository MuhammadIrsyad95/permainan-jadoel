export interface GameInfo {
  id: string;
  name: string;
  emoji: string;
  description: string;
  color: string;
  /** Single player / bot on this device. */
  solo: boolean;
  /** Set only for games that two or more browsers can really play together. */
  online?: { key: "kelereng" | "petak"; label: string };
}

export const GAMES: readonly GameInfo[] = [
  { id: "kelereng", name: "Kelereng", emoji: "🔮", description: "Bidik, sentil, dan keluarkan kelereng dari lingkaran.", color: "#1e88e5", solo: true, online: { key: "kelereng", label: "Online 1v1" } },
  { id: "petak-umpet", name: "Petak Umpet", emoji: "🙈", description: "Sembunyi di kampung sebelum hitungan selesai.", color: "#8e24aa", solo: false, online: { key: "petak", label: "Online 2–8" } },
  { id: "congklak", name: "Congklak", emoji: "🐚", description: "Kumpulkan biji terbanyak di lumbungmu.", color: "#8d6e63", solo: false },
  { id: "engklek", name: "Engklek", emoji: "🦶", description: "Lompat satu kaki melewati petak kapur.", color: "#ef6c00", solo: false },
  { id: "lompat-tali", name: "Lompat Tali", emoji: "➰", description: "Lompati karet gelang yang makin tinggi.", color: "#e53935", solo: false },
  { id: "layangan", name: "Layangan", emoji: "🪁", description: "Terbangkan layangan di langit sore.", color: "#00897b", solo: false },
];
