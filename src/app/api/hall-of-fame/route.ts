import { hallStore, reply } from "@/server/firebaseHall";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Public read: names and dates only, no player ids. */
export function GET() {
  return reply(async () => ({ entries: await hallStore().list() }));
}
