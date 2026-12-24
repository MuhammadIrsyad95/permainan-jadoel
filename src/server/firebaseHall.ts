/**
 * The Hall of Fame in Realtime Database, reached only through the Admin SDK.
 * The published rules deny browsers both nodes, so no rule change is needed.
 * Credentials come from server-side environment variables and never reach the browser.
 */
import "server-only";
import { applicationDefault, cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getDatabase } from "firebase-admin/database";
import type { HallEntry } from "../shared/hall";
import { HallError, rankHall, type HallStore, type Ticket } from "./hall";

const NAME = "hall-of-fame";

function app(): App {
  const existing = getApps().find((a) => a.name === NAME);
  if (existing) return existing;

  const projectId = process.env.FIREBASE_PROJECT_ID ?? process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const databaseURL = process.env.FIREBASE_DATABASE_URL ?? process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL;
  const key = process.env.FIREBASE_SERVICE_ACCOUNT;
  const emulated = Boolean(process.env.FIREBASE_AUTH_EMULATOR_HOST && process.env.FIREBASE_DATABASE_EMULATOR_HOST);
  // The auth emulator accepts unsigned tokens, so it must never be used for real players.
  if (emulated && process.env.VERCEL) throw new Error("Firebase emulator variables are set in production.");
  const credential = key ? cert(JSON.parse(key)) : process.env.GOOGLE_APPLICATION_CREDENTIALS ? applicationDefault() : undefined;
  if (!projectId || !databaseURL || (!credential && !emulated)) throw new HallError("Hall of Fame belum diaktifkan di server.", 503);
  return initializeApp({ projectId, databaseURL, ...(credential ? { credential } : {}) }, NAME);
}

export function hallStore(): HallStore {
  const database = getDatabase(app());
  return {
    async putTicket(uid, ticket) {
      await database.ref(`ranked/${uid}`).set(ticket);
    },
    async takeTicket(uid) {
      let taken: Ticket | null = null;
      await database.ref(`ranked/${uid}`).transaction((current: Ticket | null) => {
        taken = current;
        return null;
      });
      return taken;
    },
    async nickname(uid) {
      return (await database.ref(`users/${uid}/nickname`).get()).val() as string | null;
    },
    async updateEntry(uid, change) {
      await database.ref(`hallOfFame/${uid}`).transaction((current: HallEntry | null) => change(current));
    },
    async list() {
      const snapshot = await database.ref("hallOfFame").get();
      return rankHall(Object.values((snapshot.val() ?? {}) as Record<string, HallEntry>)).slice(0, 100);
    },
  };
}

/** The verified player behind a request. */
export async function playerOf(request: Request): Promise<string> {
  const token = request.headers.get("authorization")?.replace(/^Bearer /, "");
  const auth = getAuth(app());
  if (token) {
    try {
      return (await auth.verifyIdToken(token)).uid;
    } catch {
      // Falls through to the refusal below.
    }
  }
  throw new HallError("Masuk dengan akun dulu.", 401);
}

export async function reply(work: () => Promise<unknown>): Promise<Response> {
  try {
    return Response.json(await work());
  } catch (error) {
    if (error instanceof HallError) return Response.json({ error: error.message }, { status: error.status });
    console.error("[hall-of-fame]", error instanceof Error ? error.message : error);
    return Response.json({ error: "Server Hall of Fame sedang bermasalah." }, { status: 500 });
  }
}

/** Request bodies here are tiny; anything else is refused before parsing. */
export async function readJson(request: Request): Promise<unknown> {
  const text = await request.text();
  if (text.length > 4096) throw new HallError("Data terlalu besar.", 413);
  try {
    return JSON.parse(text);
  } catch {
    throw new HallError("Data tidak sah.", 400);
  }
}
