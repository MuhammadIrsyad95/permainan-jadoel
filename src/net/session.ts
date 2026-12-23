/** The one place that talks to the game server. */
import { Client, type Room } from "@colyseus/sdk";
import { playClack, playFlick, playScore } from "@/lib/audio";
import { getIdToken } from "@/lib/firebase/account";
import { firebaseEnabled } from "@/lib/firebase/config";
import {
  ROOM_NAMES,
  SERVER_PORT,
  type AimInput,
  type BallsMessage,
  type KelerengMatchMessage,
  type OnlineGame,
  type PetakInput,
  type PetakRoundMessage,
  type PetakSnapshot,
  type PlayerProfile,
  type RoomInfo,
  type SfxMessage,
} from "@/shared/protocol";
import { useGame } from "@/store/game";
import { netData, useOnline } from "@/store/online";
import { useSettings } from "@/store/settings";

const SESSION_KEY = "jadoel:session";
let room: Room | null = null;
let lastRound = -1;

/** Local and LAN pages use the machine that served them; deployments must configure a URL. */
export function serverUrl(): string | null {
  if (process.env.NEXT_PUBLIC_GAME_SERVER_URL) return process.env.NEXT_PUBLIC_GAME_SERVER_URL;
  const host = window.location.hostname;
  const local = host === "localhost" || /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host);
  return local ? `ws://${host}:${SERVER_PORT}` : null;
}

function profile(): PlayerProfile {
  const { playerName, look, shooter } = useSettings.getState();
  return { name: playerName, look, shooter };
}

function remember(game: OnlineGame) {
  if (room) sessionStorage.setItem(SESSION_KEY, JSON.stringify({ token: room.reconnectionToken, game }));
}

function reset(error = "") {
  room = null;
  lastRound = -1;
  netData.reset();
  sessionStorage.removeItem(SESSION_KEY);
  useOnline.setState({ status: "idle", room: null, petak: null, deadline: 0, error });
}

function describe(error: unknown) {
  const text = error instanceof Error ? error.message : "";
  if (/not found|invalid|no rooms/i.test(text)) return "Room tidak ditemukan. Periksa kodenya.";
  if (/auth_required|auth_failed|onAuth/i.test(text)) return "Server tidak bisa memverifikasi akun tamu. Muat ulang halaman.";
  if (/locked|full/i.test(text)) return "Room sudah penuh atau sedang bermain.";
  return "Tidak bisa menghubungi server game. Pastikan server sudah berjalan.";
}

function showRoom(info: RoomInfo) {
  useOnline.setState({ room: info });
  const game = useGame.getState();
  if (info.stage === "lobby") {
    if (game.screen !== "room") game.go("room");
  } else if (info.game === "petak" && game.screen !== "petak") game.go("petak");
}

function showMatch(message: KelerengMatchMessage) {
  const info = useOnline.getState().room;
  if (!info) return;
  const names: [string, string] = [0, 1].map(
    (seat) => info.players.find((p) => p.seat === seat)?.name ?? useGame.getState().online?.names[seat] ?? "Lawan",
  ) as [string, string];
  const fresh = message.round !== lastRound;
  lastRound = message.round;
  if (fresh) netData.reset();
  if (message.phase !== "rolling") {
    netData.balls = [];
    netData.shotSent = false;
  }
  useOnline.setState({ deadline: message.turnMs > 0 ? performance.now() + message.turnMs : 0 });
  useGame.getState().applyOnlineMatch(message, { seat: useOnline.getState().seat, names }, fresh);
}

function attach(joined: Room, game: OnlineGame) {
  room = joined;
  // Reconnect even if the connection drops right after joining.
  joined.reconnection.minUptime = 0;

  joined.onMessage("you", (message: { seat: number }) => useOnline.setState({ seat: message.seat }));
  joined.onMessage("room", showRoom);
  joined.onMessage("match", showMatch);
  joined.onMessage("balls", (data: BallsMessage) => {
    netData.balls.push({ at: performance.now(), data });
    if (netData.balls.length > 12) netData.balls.shift();
  });
  joined.onMessage("aim", (message: { seat: number; aim: AimInput }) => (netData.aim = message));
  joined.onMessage("sfx", ({ kind, strength }: SfxMessage) => {
    if (kind === "clack") playClack(strength);
    else if (kind === "score") playScore();
    else playFlick(strength);
  });
  joined.onMessage("petak", (message: PetakRoundMessage) =>
    useOnline.setState({ petak: message, deadline: message.msLeft > 0 ? performance.now() + message.msLeft : 0 }),
  );
  joined.onMessage("positions", (message: PetakSnapshot) => {
    netData.positions = new Map(message.players.map((p) => [p.seat, p]));
  });

  joined.onDrop(() => useOnline.setState({ status: "reconnecting" }));
  joined.onReconnect(() => {
    useOnline.setState({ status: "connected" });
    remember(game);
    joined.send("sync");
  });
  joined.onLeave(() => {
    if (room !== joined) return;
    reset("Sambungan ke room terputus.");
    useGame.getState().go("lobby");
  });

  useOnline.setState({ status: "connected", error: "", game });
  remember(game);
  joined.send("sync");
}

async function connect(game: OnlineGame, join: (client: Client) => Promise<Room>): Promise<boolean> {
  const url = serverUrl();
  if (!url) {
    useOnline.setState({ error: "Server online belum dikonfigurasi untuk alamat ini." });
    return false;
  }
  if (useOnline.getState().status === "connecting") return false;
  useOnline.setState({ status: "connecting", error: "" });
  try {
    const client = new Client(url);
    if (firebaseEnabled) {
      // The server verifies this token and takes the UID from it.
      const token = await getIdToken().catch(() => null);
      if (!token) {
        reset("Akun tamu belum siap. Periksa koneksi lalu coba lagi.");
        return false;
      }
      client.auth.token = token;
    }
    attach(await join(client), game);
    return true;
  } catch (error) {
    reset(describe(error));
    return false;
  }
}

export async function quickMatch(game: OnlineGame) {
  const ok = await connect(game, (client) => client.joinOrCreate(ROOM_NAMES[game], { profile: profile() }));
  // Matchmaking already means "I want to play".
  if (ok && game === "kelereng") setReady(true);
}

export const createPrivate = (game: OnlineGame) =>
  connect(game, (client) => client.create(ROOM_NAMES[game], { private: true, profile: profile() }));

export const joinByCode = (game: OnlineGame, code: string) =>
  connect(game, (client) => client.joinById(code.trim().toUpperCase(), { profile: profile() }));

/** After a page reload, step back into the seat we were in. */
export async function resume() {
  const saved = sessionStorage.getItem(SESSION_KEY);
  if (!saved || room) return;
  try {
    const { token, game } = JSON.parse(saved) as { token: string; game: OnlineGame };
    const ok = await connect(game, (client) => client.reconnect(token));
    if (!ok) useOnline.setState({ error: "" });
  } catch {
    sessionStorage.removeItem(SESSION_KEY);
  }
}

export function leaveRoom(to: "menu" | "lobby" = "menu") {
  const leaving = room;
  reset();
  void leaving?.leave();
  useGame.getState().go(to);
}

export const setReady = (ready: boolean) => room?.send("ready", { ready });
export const startRound = () => room?.send("start");
export const sendAim = (aim: AimInput) => room?.send("aim", aim);
export const sendShot = (aim: AimInput) => room?.send("shoot", aim);
export const sendMove = (input: PetakInput) => room?.send("move", input);
export const sendTag = () => room?.send("tag");
