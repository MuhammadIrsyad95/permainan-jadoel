/** The only writer of match statistics. Browsers have no write access to this node. */
import { addResult, type Outcome, type StoredStats } from "../../src/shared/stats";
import type { PlayerProfile } from "../../src/shared/protocol";
import { resultsDatabase } from "./firebase";

export interface Participant {
  seat: number;
  uid: string;
  profile: PlayerProfile;
}

/** Statistics are only meaningful between different accounts. */
export const distinctAccounts = (players: Participant[]) => new Set(players.map((p) => p.uid)).size === players.length;

export async function recordResults(results: { player: Participant; outcome: Outcome }[]) {
  const database = resultsDatabase();
  if (!database) return;
  await Promise.all(
    results.map(async ({ player, outcome }) => {
      try {
        await database
          .ref(`leaderboard/${player.uid}`)
          .transaction((current: StoredStats | null) => addResult(current, player.profile, outcome, Date.now()));
      } catch (error) {
        console.error("[firebase] could not save a match result", error instanceof Error ? error.message : error);
      }
    }),
  );
}
