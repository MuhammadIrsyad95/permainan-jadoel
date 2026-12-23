/**
 * Guest accounts, profiles and leaderboard reads.
 * The Firebase SDK keeps the session in IndexedDB; no token is stored by this app.
 */
import type { Auth, User } from "firebase/auth";
import type { Database } from "firebase/database";
import { cleanName } from "@/shared/protocol";
import { rank, type StoredStats } from "@/shared/stats";
import { useAccount } from "@/store/account";
import { useSettings } from "@/store/settings";
import { emulatorHost, firebaseConfig, firebaseEnabled } from "./config";

export const LEADERBOARD_SIZE = 50;

interface Services {
  auth: Auth;
  database: Database;
  authSdk: typeof import("firebase/auth");
  db: typeof import("firebase/database");
}

let services: Promise<Services> | null = null;
let started = false;
let signedIn: Promise<User> | null = null;

/** The SDK is loaded on demand so the first screen does not wait for it. */
function load(): Promise<Services> {
  services ??= (async () => {
    const [{ initializeApp }, authSdk, db] = await Promise.all([
      import("firebase/app"),
      import("firebase/auth"),
      import("firebase/database"),
    ]);
    const app = initializeApp(firebaseConfig);
    const auth = authSdk.getAuth(app);
    const database = db.getDatabase(app);
    if (emulatorHost) {
      authSdk.connectAuthEmulator(auth, `http://${emulatorHost}:9099`, { disableWarnings: true });
      db.connectDatabaseEmulator(database, emulatorHost, 9000);
    }
    return { auth, database, authSdk, db };
  })();
  return services;
}

const fail = (message: string) => useAccount.setState({ status: "error", error: message });

function describe(error: unknown) {
  const code = (error as { code?: string } | null)?.code ?? "";
  if (code.includes("network")) return "Tidak ada koneksi. Coba lagi saat internet tersambung.";
  if (code.includes("too-many-requests")) return "Terlalu banyak percobaan. Coba lagi sebentar.";
  if (code.includes("operation-not-allowed") || code.includes("admin-restricted"))
    return "Login tamu belum diaktifkan di Firebase Authentication.";
  return "Akun tamu belum bisa disiapkan.";
}

async function signInAsGuest() {
  const { auth, authSdk } = await load();
  try {
    await authSdk.signInAnonymously(auth);
  } catch (error) {
    fail(describe(error));
  }
}

/** Reads the profile, or notes that this is a first visit. */
async function loadProfile(uid: string) {
  const { database, db } = await load();
  try {
    const snapshot = await db.get(db.ref(database, `users/${uid}`));
    const saved = snapshot.val() as { nickname?: string; createdAt?: number } | null;
    if (saved?.nickname) useSettings.getState().set({ playerName: saved.nickname });
    useAccount.setState({ status: "ready", uid, joinedAt: saved?.createdAt ?? 0, needsNickname: !saved, error: "" });
  } catch {
    // Signed in, but the database is unreachable or its rules are not published yet.
    useAccount.setState({ status: "ready", uid, needsNickname: false, error: "Profil belum bisa dimuat." });
  }
}

export async function startAccount() {
  if (!firebaseEnabled || started) return;
  started = true;

  const connection = () => {
    useAccount.setState({ online: navigator.onLine });
    if (navigator.onLine && useAccount.getState().status === "error") void retryAccount();
  };
  window.addEventListener("online", connection);
  window.addEventListener("offline", connection);
  connection();

  try {
    const { auth, authSdk } = await load();
    authSdk.onAuthStateChanged(auth, (user) => {
      if (user) {
        signedIn = Promise.resolve(user);
        void loadProfile(user.uid);
      } else {
        signedIn = null;
        useAccount.setState({ status: "loading", uid: "", joinedAt: 0 });
        void signInAsGuest();
      }
    });
  } catch (error) {
    fail(describe(error));
  }
}

export async function retryAccount() {
  useAccount.setState({ status: "loading", error: "" });
  const { auth } = await load();
  if (auth.currentUser) await loadProfile(auth.currentUser.uid);
  else await signInAsGuest();
}

/** A current ID token for the game server; null when not signed in. */
export async function getIdToken(): Promise<string | null> {
  if (!firebaseEnabled) return null;
  const { auth } = await load();
  await auth.authStateReady();
  const user = auth.currentUser ?? (await signedIn);
  return user ? user.getIdToken() : null;
}

/** Saves nickname and character. `createdAt` is written once, by the server clock. */
export async function saveProfile(): Promise<boolean> {
  const { uid } = useAccount.getState();
  if (!uid) return false;
  const { database, db } = await load();
  const { playerName, look, shooter } = useSettings.getState();
  const node = db.ref(database, `users/${uid}`);
  try {
    const existing = await db.get(node);
    await db.update(node, {
      nickname: cleanName(playerName),
      look,
      shooter,
      updatedAt: db.serverTimestamp(),
      ...(existing.exists() ? {} : { createdAt: db.serverTimestamp() }),
    });
    const joinedAt = (await db.get(db.child(node, "createdAt"))).val() as number;
    useAccount.setState({ joinedAt, needsNickname: false, error: "" });
    return true;
  } catch {
    useAccount.setState({ error: "Profil belum tersimpan. Periksa koneksimu." });
    return false;
  }
}

export async function fetchMyStats(): Promise<StoredStats | null> {
  const { uid } = useAccount.getState();
  const { database, db } = await load();
  return (await db.get(db.ref(database, `leaderboard/${uid}`))).val() as StoredStats | null;
}

export async function fetchLeaderboard(): Promise<(StoredStats & { uid: string })[]> {
  const { database, db } = await load();
  const top = db.query(db.ref(database, "leaderboard"), db.orderByChild("wins"), db.limitToLast(LEADERBOARD_SIZE));
  const snapshot = await db.get(top);
  const rows = Object.entries((snapshot.val() ?? {}) as Record<string, StoredStats>);
  return rank(rows.map(([uid, stats]) => ({ ...stats, uid })));
}

/**
 * Removes the profile and the anonymous account, then starts a new guest.
 * Past leaderboard entries are owned by the server and stay.
 */
export async function resetGuest() {
  const { auth, database, db, authSdk } = await load();
  const user = auth.currentUser;
  sessionStorage.removeItem("jadoel:session");
  useSettings.getState().set({ playerName: "" });
  if (!user) return signInAsGuest();
  await db.remove(db.ref(database, `users/${user.uid}`)).catch(() => {});
  // Either call ends the session, and the auth listener signs a new guest in.
  await authSdk.deleteUser(user).catch(() => authSdk.signOut(auth));
}
