/** One conqueror of Rudi Kaluang. Written only by the server. */
export interface HallEntry {
  name: string;
  /** Always the final boss: the only way into the hall. */
  lastDefeated: string;
  /** Millisecond timestamp of the first win. */
  achievedAt: number;
  impossible: boolean;
  impossibleAt: number | null;
}
