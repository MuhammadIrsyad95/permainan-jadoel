import { hallStore, playerOf, readJson, reply } from "@/server/firebaseHall";
import { submitRanked } from "@/server/hall";

export const runtime = "nodejs";
/** Replaying a whole match, including the champion's thinking, takes a while. */
export const maxDuration = 300;

export function POST(request: Request) {
  return reply(async () => {
    const uid = await playerOf(request);
    return submitRanked(hallStore(), uid, await readJson(request));
  });
}
