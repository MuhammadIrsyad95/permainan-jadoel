import { hallStore, playerOf, readJson, reply } from "@/server/firebaseHall";
import { startRanked } from "@/server/hall";

export const runtime = "nodejs";

export function POST(request: Request) {
  return reply(async () => {
    const uid = await playerOf(request);
    return startRanked(hallStore(), uid, await readJson(request));
  });
}
