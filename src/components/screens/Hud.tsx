"use client";

import { CircleHelp, Eye, Maximize, Minimize, Pause, Sunset, Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { IconButton } from "@/components/ui/Button";
import { controls } from "@/game/controls/controlState";
import { useFullscreen, useIsTouch } from "@/hooks/useDevice";
import { useGame } from "@/store/game";
import { useSettings } from "@/store/settings";
import { useOnline } from "@/store/online";
import { Joystick } from "./Joystick";
import { useSecondsLeft } from "./PetakHud";

function Scoreboard() {
  const match = useGame((s) => s.match);
  const versus = match.mode === "versus";
  const online = useGame((s) => s.online);
  const rivalName = useGame((s) => s.rivalName);
  const label = (i: number) => (i === (online?.seat ?? 0) ? "Kamu" : (online?.names[i] ?? rivalName));
  return (
    <div className="flex gap-2">
      {match.players.map((player, i) => {
        const active = match.turn === i && !match.over;
        return (
          <div
            key={i}
            data-testid={`score-${i}`}
            className={`rounded-2xl border-b-4 px-3 py-1.5 shadow-lg transition ${
              active ? "border-[#a84a0a] bg-[#fff6e0]" : "border-[#8a7452] bg-[#fff6e0]/70"
            }`}
          >
            <p className="text-[10px] font-extrabold text-wood/70 uppercase">
              {versus ? label(i) : match.goal ? `Skor · target ${match.goal}` : "Skor"}
              {versus && active && <span className="text-[#e8650c]"> ● giliran</span>}
            </p>
            <p className="font-display text-2xl leading-none text-wood">{player.score}</p>
            <p className="text-[11px] font-bold text-wood/75">Sentilan: {player.shotsLeft}</p>
          </div>
        );
      })}
      <div className="rounded-2xl bg-black/35 px-3 py-1.5 text-center text-white">
        <p className="text-[10px] font-extrabold uppercase opacity-80">Sisa</p>
        <p className="font-display text-2xl leading-none">{match.targets.length}</p>
      </div>
    </div>
  );
}

/** Aiming time left before Magrib, in versus matches against the computer. */
function MatchClock() {
  const [left, setLeft] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setLeft(Math.ceil(controls.clockMs / 1000)), 250);
    return () => clearInterval(timer);
  }, []);
  const versus = useGame((s) => s.match.mode === "versus" && !s.match.over && !s.online);
  if (!versus) return null;
  return (
    <p
      data-testid="match-clock"
      className={`font-display flex w-fit items-center gap-1 rounded-full px-3 py-0.5 text-sm text-white ${left <= 30 ? "bg-[#c62828]" : "bg-black/45"}`}
    >
      <Sunset className="size-4" /> {left > 0 ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` : "Magrib"}
    </p>
  );
}

/** Reads the per-frame power value directly, without re-rendering React. */
function PowerMeter() {
  const wrap = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const label = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    let frame = 0;
    const tick = () => {
      const visible = controls.power > 0 && useGame.getState().phase === "aim";
      if (wrap.current) wrap.current.style.opacity = visible ? "1" : "0";
      if (bar.current) bar.current.style.width = `${controls.power * 100}%`;
      if (label.current) label.current.textContent = `TENAGA ${Math.round(controls.power * 100)}%`;
      frame = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <div ref={wrap} data-testid="power" className="w-60 max-w-[45vw] text-center opacity-0 transition-opacity">
      <span ref={label} className="font-display text-sm text-white drop-shadow" />
      <div className="h-4 overflow-hidden rounded-full border-2 border-white bg-black/40">
        <div ref={bar} className="h-full w-0 bg-gradient-to-r from-[#4caf50] via-[#ffeb3b] to-[#f44336] bg-[length:15rem_100%]" />
      </div>
    </div>
  );
}

export function FpsCounter() {
  const [fps, setFps] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setFps(controls.fps), 1000);
    return () => clearInterval(timer);
  }, []);
  return (
    <span className="safe-area pointer-events-none absolute right-2 bottom-1 text-xs font-bold text-white drop-shadow">
      {fps || "…"} FPS
    </span>
  );
}

export function Hud() {
  const phase = useGame((s) => s.phase);
  const toast = useGame((s) => s.toast);
  const online = useGame((s) => s.online);
  const turn = useGame((s) => s.match.turn);
  /** The other side is shooting: the bot offline, the opponent online. */
  const waiting = useGame((s) => (s.online ? s.match.turn !== s.online.seat : s.match.mode === "versus" && s.match.turn === 1));
  const status = useOnline((s) => s.status);
  const seconds = useSecondsLeft();
  const setPaused = useGame((s) => s.setPaused);
  const toggleView = useGame((s) => s.toggleView);
  const sound = useSettings((s) => s.sound);
  const set = useSettings((s) => s.set);
  const fullscreen = useFullscreen();
  const touch = useIsTouch();
  const rivalName = useGame((s) => s.rivalName);
  const setHelp = useGame((s) => s.setHelp);

  const hint = waiting
    ? `${online ? online.names[turn] : rivalName} sedang membidik…`
    : phase === "rolling"
      ? "Kelereng menggelinding…"
      : touch
        ? "Geser ke belakang seperti ketapel, lalu lepas"
        : "Tahan klik untuk tenaga, lepas untuk menyentil • WASD berjalan";

  return (
    <div className="safe-area pointer-events-none absolute inset-0 select-none">
      <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2">
        <div className="flex flex-col gap-1.5">
          <Scoreboard />
          <MatchClock />
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <IconButton label="Bantuan" onClick={() => setHelp(true)}>
            <CircleHelp className="size-5" />
          </IconButton>
          <IconButton label="Ganti kamera" onClick={toggleView}>
            <Eye className="size-5" />
          </IconButton>
          <IconButton label={sound ? "Matikan suara" : "Nyalakan suara"} onClick={() => set({ sound: !sound })}>
            {sound ? <Volume2 className="size-5" /> : <VolumeX className="size-5" />}
          </IconButton>
          {fullscreen.supported && (
            <IconButton label="Layar penuh" onClick={fullscreen.toggle}>
              {fullscreen.active ? <Minimize className="size-5" /> : <Maximize className="size-5" />}
            </IconButton>
          )}
          <IconButton label="Jeda" onClick={() => setPaused(true)}>
            <Pause className="size-5" />
          </IconButton>
        </div>
      </div>

      {toast && (
        <div key={toast.id} role="status" className="toast font-display absolute inset-x-0 top-24 mx-auto w-fit max-w-[90vw] short:top-20">
          {toast.text}
        </div>
      )}

      {online && seconds > 0 && phase === "aim" && (
        <p data-testid="turn-clock" className="font-display absolute inset-x-0 top-3 mx-auto w-fit rounded-full bg-black/45 px-3 py-0.5 text-white">
          {seconds} dtk
        </p>
      )}
      {status === "reconnecting" && (
        <p className="font-display absolute inset-x-0 top-36 mx-auto w-fit rounded-full bg-[#c62828] px-4 py-1 text-white">
          Menyambung ulang…
        </p>
      )}

      {touch && !waiting && phase === "aim" && (
        <div className="absolute bottom-4 left-4">
          <Joystick />
        </div>
      )}

      <div className={`absolute inset-x-0 bottom-3 flex flex-col items-center gap-2 ${phase === "over" ? "hidden" : ""}`}>
        <PowerMeter />
        <p className={`rounded-full bg-black/45 px-4 py-1 text-center text-xs font-bold text-white ${touch ? "mx-36 short:text-[11px]" : ""}`}>
          {hint}
        </p>
      </div>
    </div>
  );
}
