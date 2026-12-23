"use client";

import { Home, Play, RotateCcw, Smartphone, Star } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { soloStars, winnerOf } from "@/game/marble/rules";
import { useIsPortrait, useIsTouch } from "@/hooks/useDevice";
import { useGame } from "@/store/game";
import { leaveRoom, setReady } from "@/net/session";
import { useOnline } from "@/store/online";
import { useSettings } from "@/store/settings";
import { SettingsForm } from "./SettingsForm";

export function Modal({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div role="dialog" aria-label={title} className="safe-area absolute inset-0 flex items-center justify-center bg-black/45 p-3">
      <div className="animate-rise max-h-full w-full max-w-sm overflow-y-auto rounded-3xl border-4 border-[#c79550] bg-cream p-5 text-center shadow-2xl short:max-w-lg short:p-3">
        <h2 className="font-display mb-3 text-3xl text-wood short:mb-1 short:text-2xl">{title}</h2>
        {children}
      </div>
    </div>
  );
}

export function PauseMenu() {
  const setPaused = useGame((s) => s.setPaused);
  const startMatch = useGame((s) => s.startMatch);
  const mode = useGame((s) => s.match.mode);
  const go = useGame((s) => s.go);
  const [settings, setSettings] = useState(false);
  const online = useGame((s) => s.online !== null);

  return (
    <Modal title={online ? "Menu" : "Jeda"}>
      {online && <p className="mb-2 text-sm font-bold text-wood/70">Permainan online tidak bisa dijeda.</p>}
      <div className="flex flex-col gap-2.5 short:gap-1.5">
        {settings ? (
          <>
            <SettingsForm />
            <Button onClick={() => setSettings(false)}>Kembali</Button>
          </>
        ) : (
          <>
            <Button variant="primary" onClick={() => setPaused(false)}>
              <Play className="size-5 fill-current" /> Lanjutkan
            </Button>
            {!online && (
              <Button onClick={() => startMatch(mode)}>
                <RotateCcw className="size-5" /> Ulangi
              </Button>
            )}
            <Button onClick={() => setSettings(true)}>Pengaturan</Button>
            <Button onClick={() => (online ? leaveRoom() : go("menu"))}>
              <Home className="size-5" /> {online ? "Keluar Room" : "Menu Utama"}
            </Button>
          </>
        )}
      </div>
    </Modal>
  );
}

export function GameOver() {
  const match = useGame((s) => s.match);
  const newRecord = useGame((s) => s.newRecord);
  const startMatch = useGame((s) => s.startMatch);
  const go = useGame((s) => s.go);
  const bestSolo = useSettings((s) => s.bestSolo);
  const online = useGame((s) => s.online);
  const room = useOnline((s) => s.room);
  const me = room?.players.find((p) => p.seat === online?.seat);
  const alone = (room?.players.length ?? 0) < 2;
  const names = online ? online.names : ["Kamu", "Udin"];
  const mySeat = online?.seat ?? 0;

  const solo = match.mode === "solo";
  const winner = winnerOf(match);
  const stars = soloStars(match.players[0].score);
  const forfeit = online?.forfeitBy !== null && online?.forfeitBy !== undefined;
  const title = solo
    ? "Selesai!"
    : forfeit
      ? "Lawan Keluar, Kamu Menang!"
      : winner === null
        ? "Seri!"
        : winner === mySeat
          ? "Kamu Menang!"
          : `${names[winner]} Menang!`;

  return (
    <Modal title={title}>
      {solo ? (
        <>
          <div className="flex justify-center gap-2" aria-label={`${stars} dari 3 bintang`}>
            {[1, 2, 3].map((i) => (
              <Star key={i} className={`size-12 short:size-8 ${i <= stars ? "fill-[#ffc107] text-[#e08e00]" : "text-wood/25"}`} />
            ))}
          </div>
          <p className="font-display mt-1 text-5xl text-[#e8650c] short:text-3xl">{match.players[0].score} poin</p>
          <p className="text-sm font-bold text-wood/75">
            {match.players[0].collected} kelereng dalam {match.shotsTaken} sentilan
          </p>
          <p className="text-sm font-extrabold text-wood">{newRecord ? "🎉 Rekor baru!" : `Rekor: ${bestSolo} poin`}</p>
        </>
      ) : (
        <div className="flex justify-center gap-4">
          {match.players.map((player, i) => (
            <div key={i} className={`flex-1 rounded-2xl p-3 short:p-1.5 ${winner === i ? "bg-[#ffe29a]" : "bg-white/70"}`}>
              <p className="font-bold text-wood">{i === mySeat ? "Kamu" : names[i]}</p>
              <p className="font-display text-4xl text-[#e8650c] short:text-2xl">{player.score}</p>
              <p className="text-xs font-semibold text-wood/70">{player.collected} kelereng</p>
            </div>
          ))}
        </div>
      )}
      <div className="mt-4 flex flex-col gap-2 short:mt-2 short:flex-row">
        {online ? (
          <Button
            variant="green"
            className="short:flex-1"
            disabled={me?.ready}
            onClick={() => (alone ? leaveRoom("lobby") : setReady(true))}
          >
            <RotateCcw className="size-5" /> {alone ? "Cari Lawan Lagi" : me?.ready ? "Menunggu lawan…" : "Main Lagi"}
          </Button>
        ) : (
          <Button variant="green" className="short:flex-1" onClick={() => startMatch(match.mode)}>
            <RotateCcw className="size-5" /> Main Lagi
          </Button>
        )}
        <Button className="short:flex-1" onClick={() => (online ? leaveRoom() : go("menu"))}>
          <Home className="size-5" /> {online ? "Keluar" : "Menu Utama"}
        </Button>
      </div>
    </Modal>
  );
}

/** Phones play best sideways. Shown once; the player may continue in portrait. */
export function RotateHint() {
  const touch = useIsTouch();
  const portrait = useIsPortrait();
  const [dismissed, setDismissed] = useState(false);
  if (!touch || !portrait || dismissed) return null;
  return (
    <Modal title="Putar HP-mu">
      <Smartphone className="mx-auto mb-3 size-16 rotate-90 text-[#f2761b]" />
      <p className="mb-4 text-sm font-bold text-wood/80">Kelereng paling seru dimainkan dalam posisi mendatar.</p>
      <Button className="mx-auto" onClick={() => setDismissed(true)}>
        Lanjut tegak saja
      </Button>
    </Modal>
  );
}
