export interface GameInfo {
  id: string;
  name: string;
  emoji: string;
  description: string;
  color: string;
  playable: boolean;
}

export const GAMES: readonly GameInfo[] = [
  { id: "kelereng", name: "Kelereng", emoji: "🔮", description: "Bidik, sentil, dan keluarkan kelereng dari lingkaran.", color: "#1e88e5", playable: true },
  { id: "petak-umpet", name: "Petak Umpet", emoji: "🙈", description: "Sembunyi di kampung sebelum hitungan selesai.", color: "#8e24aa", playable: false },
  { id: "congklak", name: "Congklak", emoji: "🐚", description: "Kumpulkan biji terbanyak di lumbungmu.", color: "#8d6e63", playable: false },
  { id: "engklek", name: "Engklek", emoji: "🦶", description: "Lompat satu kaki melewati petak kapur.", color: "#ef6c00", playable: false },
  { id: "lompat-tali", name: "Lompat Tali", emoji: "➰", description: "Lompati karet gelang yang makin tinggi.", color: "#e53935", playable: false },
  { id: "layangan", name: "Layangan", emoji: "🪁", description: "Terbangkan layangan di langit sore.", color: "#00897b", playable: false },
];
