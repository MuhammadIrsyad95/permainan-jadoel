"use client";

import { RefreshCw, Save, Trophy, User } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Modal } from "@/components/screens/Overlays";
import { Button } from "@/components/ui/Button";
import { Panel } from "@/components/ui/Panel";
import { OUTFITS } from "@/config/character";
import { FEATURES } from "@/config/features";
import { fetchLeaderboard, fetchMyStats, resetGuest, retryAccount, saveProfile } from "@/lib/firebase/account";
import { NAME_MAX } from "@/shared/protocol";
import type { StoredStats } from "@/shared/stats";
import { useAccount } from "@/store/account";
import { useGame } from "@/store/game";
import { useSettings } from "@/store/settings";

const FIELD = "w-full rounded-xl border-2 border-[#e0c28c] bg-white px-3 py-2 font-extrabold text-wood outline-none focus:border-[#f58a21]";
const percent = (rate: number) => `${Math.round(rate * 100)}%`;

/** A small portrait in the colours of the player's character. */
function Avatar({ look }: { look: StoredStats["look"] }) {
  const shirt = OUTFITS[look?.outfit] ?? OUTFITS.seragam;
  return (
    <span aria-hidden className="relative inline-block size-8 shrink-0 overflow-hidden rounded-full border-2 border-[#c79550] bg-[#cfe9f5]">
      <span className="absolute top-1 left-1.5 size-4 rounded-full" style={{ background: look?.skin }} />
      <span className="absolute bottom-0 left-0.5 h-3 w-6 rounded-t-full" style={{ background: shirt.shirt }} />
      <span className="absolute top-0.5 left-1.5 h-2 w-4 rounded-t-full bg-[#1d1410]" />
    </span>
  );
}

function statusText(status: string, online: boolean, name: string) {
  if (!online) return "Tidak ada internet";
  if (status === "ready") return `Tersambung • ${name || "Anak Kampung"}`;
  return status === "loading" ? "Menyambungkan akun…" : "Akun belum tersambung";
}

/** Connection state, shown on the main menu with the account buttons. */
export function AccountBar() {
  const go = useGame((s) => s.go);
  const { status, online, error } = useAccount();
  const name = useSettings((s) => s.playerName);
  if (status === "disabled") return null;
  const color = !online || status === "error" ? "#c62828" : status === "ready" ? "#2e9b4e" : "#f2a81b";

  return (
    <div className="animate-rise flex w-full max-w-xs flex-col gap-1.5 short:absolute short:top-20 short:right-4 short:w-40">
      <p
        data-testid="account-status"
        role="status"
        className="flex items-center gap-2 rounded-full bg-[#fff6e0]/95 px-3 py-1 text-xs font-extrabold text-wood shadow"
      >
        <span className="size-2.5 shrink-0 rounded-full" style={{ background: color }} />
        <span className="flex-1 truncate">{statusText(status, online, name)}</span>
        {status === "error" && (
          <button type="button" className="underline" onClick={() => void retryAccount()}>
            Coba lagi
          </button>
        )}
      </p>
      {status === "error" && <p className="rounded-xl bg-[#ffe0d6] px-3 py-1 text-xs font-bold text-[#a3290f]">{error}</p>}
      <div className="flex gap-2 short:flex-col">
        <Button className="flex-1" onClick={() => go("profile")}>
          <User className="size-5" /> Profil
        </Button>
        {/* The leaderboard counts online matches, which are hidden for now. */}
        {FEATURES.onlineVs && (
          <Button className="flex-1" onClick={() => go("leaderboard")}>
            <Trophy className="size-5" /> Peringkat
          </Button>
        )}
      </div>
    </div>
  );
}

/** Asked once, the first time a guest opens the game. */
export function NicknamePrompt() {
  const [name, setName] = useState(() => useSettings.getState().playerName);
  const [busy, setBusy] = useState(false);

  const save = async (value: string) => {
    setBusy(true);
    useSettings.getState().set({ playerName: value.trim() });
    // A failed save is reported on the profile screen; do not trap the player here.
    if (!(await saveProfile())) useAccount.setState({ needsNickname: false });
  };

  return (
    <Modal title="Siapa namamu?">
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          void save(name);
        }}
      >
        <input
          aria-label="Nama panggilan"
          className={FIELD}
          value={name}
          maxLength={NAME_MAX}
          placeholder="Anak Kampung"
          onChange={(e) => setName(e.target.value)}
        />
        <p className="text-center text-xs font-bold text-wood/70">Kamu bermain sebagai tamu. Tanpa email atau kata sandi.</p>
        <Button type="submit" variant="green" disabled={busy}>
          <Save className="size-5" /> Simpan
        </Button>
      </form>
    </Modal>
  );
}

function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="rounded-xl bg-white px-2 py-2 text-center">
      <p className="font-display text-2xl text-wood">{value}</p>
      <p className="text-[11px] font-extrabold text-wood/60 uppercase">{label}</p>
    </div>
  );
}

export function ProfileScreen() {
  const go = useGame((s) => s.go);
  const { status, uid, joinedAt, error } = useAccount();
  const playerName = useSettings((s) => s.playerName);
  const look = useSettings((s) => s.look);
  const [stats, setStats] = useState<StoredStats | null>(null);
  const [message, setMessage] = useState("");
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    if (status !== "ready") return;
    let active = true;
    fetchMyStats()
      .then((result) => active && setStats(result))
      .catch(() => active && setMessage("Statistik belum bisa dimuat."));
    return () => {
      active = false;
    };
  }, [status, uid]);

  const save = async () => setMessage((await saveProfile()) ? "Profil tersimpan." : "");

  return (
    <Panel title="Profil Pemain" onBack={() => go("menu")}>
      {status !== "ready" ? (
        <p className="text-center font-extrabold text-wood/70">{status === "error" ? error : "Menyiapkan akun tamu…"}</p>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="flex items-end gap-2">
            <Avatar look={look} />
            <label className="flex-1 font-display text-wood">
              Nama panggilan
              <input
                className={`${FIELD} mt-1 font-sans`}
                value={playerName}
                maxLength={NAME_MAX}
                placeholder="Anak Kampung"
                onChange={(e) => useSettings.getState().set({ playerName: e.target.value })}
              />
            </label>
            <Button variant="green" onClick={() => void save()}>
              <Save className="size-5" /> Simpan
            </Button>
          </div>
          {(message || error) && <p role="status" className="text-center text-sm font-extrabold text-wood">{error || message}</p>}
          <div className="grid grid-cols-4 gap-2" data-testid="my-stats">
            <Stat label="Main" value={stats?.matches ?? 0} />
            <Stat label="Menang" value={stats?.wins ?? 0} />
            <Stat label="Kalah" value={stats?.losses ?? 0} />
            <Stat label="Rasio" value={percent(stats?.winRate ?? 0)} />
          </div>
          <p className="text-xs font-bold text-wood/65">
            Bergabung: {joinedAt ? new Date(joinedAt).toLocaleDateString("id-ID", { dateStyle: "long" }) : "belum disimpan"}
            <br />
            ID pemain: <span data-testid="uid" className="break-all">{uid}</span>
          </p>
          <Button variant="ghost" onClick={() => setConfirming(true)}>
            <RefreshCw className="size-5" /> Reset Akun Tamu
          </Button>
        </div>
      )}
      {confirming && (
        <Modal title="Reset akun tamu?">
          <p className="mb-3 text-center text-sm font-bold text-wood">
            Kamu akan mendapat ID baru. Profil dan statistik lama tidak bisa diambil kembali.
          </p>
          <div className="flex gap-2">
            <Button className="flex-1" onClick={() => setConfirming(false)}>
              Batal
            </Button>
            <Button
              variant="primary"
              className="flex-1"
              onClick={() => {
                setConfirming(false);
                setStats(null);
                void resetGuest();
              }}
            >
              Ya, Reset
            </Button>
          </div>
        </Modal>
      )}
    </Panel>
  );
}

export function LeaderboardScreen() {
  const go = useGame((s) => s.go);
  const { status, uid, error } = useAccount();
  const [rows, setRows] = useState<(StoredStats & { uid: string })[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (status !== "ready") return;
    let active = true;
    fetchLeaderboard()
      .then((result) => {
        if (!active) return;
        setRows(result);
        setFailed(false);
      })
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
  }, [status, attempt]);

  let notice = "";
  if (status !== "ready") notice = status === "error" ? error : "Menyiapkan akun tamu…";
  else if (failed) notice = "Peringkat belum bisa dimuat.";
  else if (!rows) notice = "Memuat…";
  else if (rows.length === 0) notice = "Belum ada pertandingan online yang selesai.";

  return (
    <Panel
      title="Papan Peringkat"
      onBack={() => go("menu")}
      footer={
        <Button className="w-full" onClick={() => setAttempt((n) => n + 1)}>
          <RefreshCw className="size-5" /> Muat Ulang
        </Button>
      }
    >
      {notice ? (
        <p className="text-center font-extrabold text-wood/70">{notice}</p>
      ) : (
        <table className="w-full border-separate border-spacing-y-1 text-sm font-extrabold text-wood" data-testid="leaderboard">
          <thead className="text-[11px] text-wood/60 uppercase">
            <tr>
              <th>#</th>
              <th className="text-left">Pemain</th>
              <th>Main</th>
              <th>Menang</th>
              <th>Rasio</th>
            </tr>
          </thead>
          <tbody>
            {rows!.map((row, index) => (
              <tr key={row.uid} className={row.uid === uid ? "bg-[#ffe29a]" : "bg-white"}>
                <td className="rounded-l-xl py-1.5 text-center">{index + 1}</td>
                <td>
                  <span className="flex items-center gap-2">
                    <Avatar look={row.look} />
                    {row.nickname}
                  </span>
                </td>
                <td className="text-center">{row.matches}</td>
                <td className="text-center">{row.wins}</td>
                <td className="rounded-r-xl text-center">{percent(row.winRate)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Panel>
  );
}
