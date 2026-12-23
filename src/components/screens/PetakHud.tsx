"use client";

import { Eye, Home, Menu, Play, RotateCcw, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { Button, IconButton } from "@/components/ui/Button";
import { useIsTouch } from "@/hooks/useDevice";
import { leaveRoom, sendTag, startRound } from "@/net/session";
import { useGame } from "@/store/game";
import { useOnline } from "@/store/online";
import { Joystick } from "./Joystick";
import { Modal } from "./Overlays";

export function useSecondsLeft() {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const update = () => {
      const { deadline } = useOnline.getState();
      setSeconds(deadline ? Math.max(0, Math.ceil((deadline - performance.now()) / 1000)) : 0);
    };
    update();
    const timer = setInterval(update, 200);
    return () => clearInterval(timer);
  }, []);
  return seconds;
}

const STATUS = { playing: "", found: "ketemu", safe: "selamat" };

export function PetakHud() {
  const petak = useOnline((s) => s.petak);
  const room = useOnline((s) => s.room);
  const seat = useOnline((s) => s.seat);
  const status = useOnline((s) => s.status);
  const paused = useGame((s) => s.paused);
  const setPaused = useGame((s) => s.setPaused);
  const touch = useIsTouch();
  const seconds = useSecondsLeft();
  if (!petak || !room) return null;

  const me = petak.players.find((p) => p.seat === seat);
  const seeker = me?.role === "seeker";
  const host = room.players.find((p) => p.seat === seat)?.host;
  const name = (s: number) => room.players.find((p) => p.seat === s)?.name ?? "?";
  const over = petak.phase === "over";

  const hint =
    petak.phase === "hiding"
      ? seeker
        ? "Tutup mata dan berhitung…"
        : "Cari tempat sembunyi!"
      : me?.status === "found"
        ? "Kamu ketemu. Tonton sampai ronde selesai."
        : me?.status === "safe"
          ? "HONG! Kamu selamat."
          : seeker
            ? touch
              ? "Dekati, hadapkan badan, lalu tekan KETEMU!"
              : "WASD bergerak • Spasi / E untuk KETEMU!"
            : "Jangan sampai terlihat. Sentuh tiang bendera untuk selamat!";

  return (
    <div className="safe-area pointer-events-none absolute inset-0 select-none">
      {seeker && petak.phase === "hiding" && (
        <div data-testid="blindfold" className="absolute inset-0 flex flex-col items-center justify-center bg-[#1b110b] text-white">
          <Eye className="size-14 opacity-50" />
          <p className="font-display text-8xl">{seconds}</p>
          <p className="font-bold">Kamu jaga. Hitung dulu, jangan mengintip!</p>
        </div>
      )}

      <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2">
        <ul data-testid="petak-players" className="max-w-[42vw] rounded-2xl bg-[#fff6e0]/90 px-3 py-1.5 text-xs font-extrabold text-wood shadow-lg">
          {petak.players.map((p) => (
            <li key={p.seat} className="flex items-center gap-1.5">
              <span aria-label={p.role === "seeker" ? "penjaga" : "bersembunyi"}>{p.role === "seeker" ? "👀" : "🙈"}</span>
              <span className={`truncate ${p.status === "found" ? "line-through opacity-60" : ""}`}>
                {name(p.seat)}
                {p.seat === seat && " (kamu)"}
              </span>
              <span className="text-[10px] uppercase opacity-70">{STATUS[p.status]}</span>
              <span className="ml-auto pl-2">{p.score}</span>
            </li>
          ))}
        </ul>
        <div className="rounded-2xl bg-black/45 px-4 py-1 text-center text-white">
          <p className="text-[10px] font-extrabold uppercase opacity-80">
            {petak.phase === "hiding" ? "Sembunyi" : petak.phase === "seeking" ? "Pencarian" : "Selesai"}
          </p>
          <p className="font-display text-2xl leading-none">{seconds}</p>
        </div>
        <IconButton label="Menu" onClick={() => setPaused(true)}>
          <Menu className="size-5" />
        </IconButton>
      </div>

      {petak.note && !over && (
        <div key={petak.note} role="status" className="toast font-display absolute inset-x-0 top-24 mx-auto w-fit max-w-[80vw]">
          {petak.note}
        </div>
      )}
      {status === "reconnecting" && (
        <p className="font-display absolute inset-x-0 top-36 mx-auto w-fit rounded-full bg-[#c62828] px-4 py-1 text-white">
          Menyambung ulang…
        </p>
      )}

      {touch && !over && (
        <div className="absolute bottom-4 left-4">
          <Joystick />
        </div>
      )}
      {seeker && petak.phase === "seeking" && (
        <div className="pointer-events-auto absolute right-4 bottom-14">
          <Button variant="primary" className="py-4 text-xl" onClick={sendTag}>
            <Search className="size-6" /> KETEMU!
          </Button>
        </div>
      )}
      {!over && (
        <p className={`absolute inset-x-0 bottom-3 mx-auto w-fit max-w-[60vw] rounded-full bg-black/50 px-4 py-1 text-center text-xs font-bold text-white ${touch ? "max-w-[45vw]" : ""}`}>
          {hint}
        </p>
      )}

      {over && !paused && (
        <div className="pointer-events-auto">
          <Modal title="Ronde Selesai">
            <ol className="mb-3 flex flex-col gap-1 text-left">
              {[...petak.players]
                .sort((a, b) => b.score - a.score)
                .map((p, i) => (
                  <li key={p.seat} className={`flex justify-between rounded-xl px-3 py-1 font-extrabold text-wood ${i === 0 ? "bg-[#ffe29a]" : "bg-white/70"}`}>
                    <span>
                      {i + 1}. {name(p.seat)}
                      {p.seat === seat && " (kamu)"}
                    </span>
                    <span>{p.score} poin</span>
                  </li>
                ))}
            </ol>
            <div className="flex flex-col gap-2">
              {host ? (
                <Button variant="green" disabled={room.players.filter((p) => p.connected).length < room.minPlayers} onClick={startRound}>
                  <RotateCcw className="size-5" /> Ronde Berikutnya
                </Button>
              ) : (
                <p className="text-sm font-bold text-wood/70">Menunggu tuan rumah…</p>
              )}
              <Button onClick={() => leaveRoom()}>
                <Home className="size-5" /> Keluar
              </Button>
            </div>
          </Modal>
        </div>
      )}

      {paused && (
        <div className="pointer-events-auto">
          <Modal title="Menu">
            <p className="mb-2 text-sm font-bold text-wood/70">Permainan online tidak bisa dijeda.</p>
            <div className="flex flex-col gap-2">
              <Button variant="primary" onClick={() => setPaused(false)}>
                <Play className="size-5 fill-current" /> Lanjutkan
              </Button>
              <Button onClick={() => leaveRoom()}>
                <Home className="size-5" /> Keluar Room
              </Button>
            </div>
          </Modal>
        </div>
      )}
    </div>
  );
}
