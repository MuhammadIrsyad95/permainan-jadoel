/**
 * Firebase on the game server: who is this player, and where results are stored.
 * The service account is read from GOOGLE_APPLICATION_CREDENTIALS and never leaves this process.
 */
import { applicationDefault, deleteApp, initializeApp, type App } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getDatabase, type Database } from "firebase-admin/database";

let app: App | null = null;
let canRecord = false;

export function initFirebase() {
  const projectId = process.env.FIREBASE_PROJECT_ID;
  if (app || !projectId) {
    if (!projectId) console.warn("[firebase] FIREBASE_PROJECT_ID is not set: players are anonymous and nothing is recorded.");
    return;
  }

  const emulated = Boolean(process.env.FIREBASE_AUTH_EMULATOR_HOST || process.env.FIREBASE_DATABASE_EMULATOR_HOST);
  // The auth emulator accepts unsigned tokens, so it must never be used for real players.
  if (emulated && process.env.NODE_ENV === "production") throw new Error("Firebase emulator variables are set in production.");

  const databaseURL = process.env.FIREBASE_DATABASE_URL;
  const credentials = Boolean(process.env.GOOGLE_APPLICATION_CREDENTIALS);
  app = initializeApp({ projectId, databaseURL, ...(credentials ? { credential: applicationDefault() } : {}) }, "game-server");
  canRecord = Boolean(databaseURL && (credentials || process.env.FIREBASE_DATABASE_EMULATOR_HOST));

  console.log(`[firebase] verifying ID tokens for project ${projectId}${emulated ? " (emulator)" : ""}`);
  if (!canRecord) console.warn("[firebase] no database credentials: match results will NOT be saved.");
}

export async function closeFirebase() {
  const closing = app;
  app = null;
  canRecord = false;
  if (closing) await deleteApp(closing);
}

/** When false, the server runs without accounts (local play without Firebase). */
export const authRequired = () => app !== null;

/** The verified UID, or null when the token is missing, forged or expired. */
export async function verifyPlayer(token: string | undefined): Promise<string | null> {
  if (!app || !token) return null;
  try {
    return (await getAuth(app).verifyIdToken(token)).uid;
  } catch {
    return null;
  }
}

export const resultsDatabase = (): Database | null => (app && canRecord ? getDatabase(app) : null);
