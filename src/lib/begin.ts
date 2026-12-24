/** Starts a match, asking the server for a seed when the win could enter the Hall of Fame. */
import { FINAL_BOSS } from "@/config/opponents";
import type { GameSetup } from "@/shared/kelereng/setup";
import { useAccount } from "@/store/account";
import { useGame } from "@/store/game";
import { startRanked } from "./ranked";

export const countsForHall = (setup: GameSetup) => setup.kind === "tantangan" && setup.opponent === FINAL_BOSS.id;

export async function beginMatch(setup: GameSetup) {
  const { startMatch, notify } = useGame.getState();
  if (!countsForHall(setup) || setup.kind !== "tantangan") return startMatch(setup);
  if (useAccount.getState().status !== "ready") {
    startMatch(setup);
    notify("Tanpa akun: kemenangan ini tidak masuk Hall of Fame.");
    return;
  }
  try {
    const { seed } = await startRanked(setup.impossible);
    startMatch(setup, seed);
  } catch {
    startMatch(setup);
    notify("Hall of Fame belum aktif. Main seperti biasa.");
  }
}
