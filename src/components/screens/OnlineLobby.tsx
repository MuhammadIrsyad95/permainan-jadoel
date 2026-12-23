"use client";

import { Copy, DoorOpen, Globe, Lock, Play, Share2, Wifi, WifiOff } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Panel } from "@/components/ui/Panel";
import { SHOOTERS } from "@/config/marbles";
import { createPrivate, joinByCode, leaveRoom, quickMatch, setReady, startRound } from "@/net/session";
import { CODE_LENGTH, NAME_MAX } from "@/shared/protocol";
import { useGame } from "@/store/game";
import { useOnline } from "@/store/online";
import { useSettings } from "@/store/settings";

const TITLES = { kelereng: "Kelereng Online 1v1", petak: "Petak Umpet Online" };
const FIELD = "w-full rounded-xl border-2 border-[#e0c28c] bg-white px-3 py-2 font-extrabold text-wood outline-none focus:border-[#f58a21]";

export function OnlineLobby() {
  const go = useGame((s) => s.go);
  const { game, status, error, invite } = useOnline();
  const playerName = useSettings((s) => s.playerName);
  const shooter = useSettings((s) => s.shooter);
  const set = useSettings((s) => s.set);
  const [code, setCode] = useState(invite);
  const busy = status === "connecting";

  return (
    <Panel title={TITLES[game]} onBack={() => go("menu")}>
      <div className="flex flex-col gap-3">
        {error && (
          <p role="alert" className="rounded-xl bg-[#ffe0d6] px-3 py-2 text-sm font-extrabold text-[#a3290f]">
            {error}
          </p>
        )}
        <label className="font-display text-wood">
          Nama panggilan
          <input
            className={`${FIELD} mt-1 font-sans`}
            value={playerName}
            maxLength={NAME_MAX}
            placeholder="Anak Kampung"
            onChange={(e) => set({ playerName: e.target.value })}
          />
        </label>
        {game === "kelereng" && (
          <div className="flex flex-wrap gap-2" aria-label="Pilih gacoan">
            {SHOOTERS.map((spec) => (
              <button
                key={spec.id}
                type="button"
                aria-pressed={spec.id === shooter}
                onClick={() => set({ shooter: spec.id })}
                className={`flex-1 rounded-xl border-2 px-2 py-1.5 text-xs font-extrabold whitespace-nowrap ${
                  spec.id === shooter ? "border-[#a84a0a] bg-[#f58a21] text-white" : "border-[#e0c28c] bg-white/70 text-wood"
                }`}
              >
                {spec.name}
              </button>
            ))}
          </div>
        )}
        <div className="grid gap-2 sm:grid-cols-2">
          <Button variant="primary" disabled={busy} onClick={() => quickMatch(game)}>
            <Globe className="size-5" /> Cari Lawan Cepat
          </Button>
          <Button variant="green" disabled={busy} onClick={() => createPrivate(game)}>
            <Lock className="size-5" /> Buat Room Privat
          </Button>
        </div>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (code.length === CODE_LENGTH) void joinByCode(game, code);
          }}
        >
          <input
            aria-label="Kode room"
            className={`${FIELD} text-center tracking-[0.3em] uppercase`}
            value={code}
            maxLength={CODE_LENGTH}
            placeholder="KODE"
            onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
          />
          <Button type="submit" disabled={busy || code.length !== CODE_LENGTH}>
            <DoorOpen className="size-5" /> Gabung
          </Button>
        </form>
        {busy && <p className="text-center text-sm font-extrabold text-wood/70">Menghubungkan…</p>}
      </div>
    </Panel>
  );
}

export function WaitingRoom() {
  const room = useOnline((s) => s.room);
  const seat = useOnline((s) => s.seat);
  const status = useOnline((s) => s.status);
  const [copied, setCopied] = useState(false);
  if (!room) return null;

  const me = room.players.find((p) => p.seat === seat);
  const connected = room.players.filter((p) => p.connected).length;
  const link = `${window.location.origin}/?game=${room.game}&room=${room.code}`;

  const invite = async () => {
    try {
      if (navigator.share) await navigator.share({ title: "Permainan Jadoel", text: `Main bareng! Kode room: ${room.code}`, url: link });
      else {
        await navigator.clipboard.writeText(link);
        setCopied(true);
      }
    } catch {
      // Sharing was dismissed or the clipboard is blocked; the code is on screen.
    }
  };

  return (
    <Panel
      title={TITLES[room.game]}
      onBack={() => leaveRoom("lobby")}
      footer={
        room.game === "kelereng" ? (
          <Button variant="green" className="w-full" disabled={me?.ready} onClick={() => setReady(true)}>
            <Play className="size-5 fill-current" /> {me?.ready ? "Menunggu lawan…" : "Saya Siap"}
          </Button>
        ) : me?.host ? (
          <Button variant="green" className="w-full" disabled={connected < room.minPlayers} onClick={startRound}>
            <Play className="size-5 fill-current" />
            {connected < room.minPlayers ? `Butuh minimal ${room.minPlayers} pemain` : "Mulai Ronde"}
          </Button>
        ) : (
          <p className="text-center font-extrabold text-wood/70">Menunggu tuan rumah memulai…</p>
        )
      }
    >
      <div className="flex flex-col gap-3 text-center">
        <div className="rounded-2xl bg-[#5d3a22] p-3 text-[#fff3d6]">
          <p className="text-xs font-bold uppercase opacity-80">{room.private ? "Kode room privat" : "Room publik"}</p>
          <p data-testid="room-code" className="font-display text-4xl tracking-[0.25em]">
            {room.code}
          </p>
        </div>
        <Button onClick={invite}>
          {copied ? <Copy className="size-5" /> : <Share2 className="size-5" />}
          {copied ? "Tautan disalin!" : "Undang Teman"}
        </Button>
        <ul className="flex flex-col gap-1.5">
          {room.players.map((player) => (
            <li key={player.seat} className="flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-left font-extrabold text-wood">
              {player.connected ? <Wifi className="size-4 text-[#2e9b4e]" /> : <WifiOff className="size-4 text-[#c62828]" />}
              <span className="flex-1">
                {player.name}
                {player.seat === seat && " (kamu)"}
                {player.host && " ★"}
              </span>
              {player.ready && <span className="rounded-full bg-[#2e9b4e] px-2 py-0.5 text-[11px] text-white">SIAP</span>}
              {player.wins > 0 && <span className="text-xs">{player.wins} menang</span>}
            </li>
          ))}
        </ul>
        <p className="text-xs font-bold text-wood/65">
          {room.players.length}/{room.maxPlayers} pemain
          {status === "reconnecting" && " • menyambung ulang…"}
        </p>
      </div>
    </Panel>
  );
}
