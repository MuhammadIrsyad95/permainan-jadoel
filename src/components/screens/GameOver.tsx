"use client";

import { Home, Play, RotateCcw, Trophy } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { LEVELS, levelStars } from "@/config/adventure";
import { FINAL_BOSS, OPPONENTS } from "@/config/opponents";
import { soloStars, winnerOf } from "@/game/marble/rules";
import { beginMatch, countsForHall } from "@/lib/begin";
import { submitRanked } from "@/lib/ranked";
import { leaveRoom, setReady } from "@/net/session";
import { useGame } from "@/store/game";
import { useOnline } from "@/store/online";
import { useSettings } from "@/store/settings";
import { Stars } from "./AdventureScreen";
import { Modal } from "./Overlays";

/** Sends a won final-boss match to the server and reports what it decided. */
function HallStatus() {
  const [status, setStatus] = useState("Server sedang memeriksa kemenanganmu…");
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    const { moves } = useGame.getState();
    submitRanked(useSettings.getState().shooter, moves)
      .then((r) => setStatus(r.recorded ? "Namamu tercatat di Hall of Fame!" : "Server tidak mengesahkan kemenangan ini."))
      .catch((e: Error) => setStatus(`Belum tercatat di Hall of Fame: ${e.message}`));
  }, []);
  return (
    <p role="status" data-testid="hall-status" className="mt-2 rounded-xl bg-[#fff0cc] px-3 py-1 text-xs font-extrabold text-wood">
      {status}
    </p>
  );
}

export function GameOver() {
  const match = useGame((s) => s.match);
  const setup = useGame((s) => s.setup);
  const ranked = useGame((s) => s.ranked);
  const rivalName = useGame((s) => s.rivalName);
  const newRecord = useGame((s) => s.newRecord);
  const go = useGame((s) => s.go);
  const prepare = useGame((s) => s.prepare);
  const bestSolo = useSettings((s) => s.bestSolo);
  const online = useGame((s) => s.online);
  const room = useOnline((s) => s.room);
  const me = room?.players.find((p) => p.seat === online?.seat);
  const alone = (room?.players.length ?? 0) < 2;

  const names = online ? online.names : ["Kamu", rivalName];
  const mySeat = online?.seat ?? 0;
  const solo = match.mode === "solo";
  const winner = winnerOf(match);
  const mine = match.players[0];
  const forfeit = online?.forfeitBy !== null && online?.forfeitBy !== undefined;

  const level = setup.kind === "petualangan" ? LEVELS[setup.level] : null;
  const passed = level ? mine.score >= level.goal : false;
  const champion = setup.kind === "tantangan" ? OPPONENTS.findIndex((o) => o.id === setup.opponent) : -1;
  const beat = setup.kind === "tantangan" && winner === 0;
  const impossibleWin = beat && setup.kind === "tantangan" && setup.impossible;

  let title: string;
  if (level) title = passed ? "Arena Selesai!" : "Belum Berhasil";
  else if (solo) title = "Selesai!";
  else if (forfeit) title = "Lawan Keluar, Kamu Menang!";
  else if (impossibleWin) title = "LEGENDA KELERENG!";
  else if (winner === null) title = "Seri!";
  else title = winner === mySeat ? "Kamu Menang!" : `${names[winner]} Menang!`;

  /** The next step after a win, if there is one. */
  let next: (() => void) | null = null;
  let nextLabel = "";
  if (beat && setup.kind === "tantangan" && !setup.impossible && champion < OPPONENTS.length - 1) {
    const opponent = OPPONENTS[champion + 1];
    next = () => prepare({ kind: "tantangan", opponent: opponent.id, impossible: false });
    nextLabel = `Lawan ${opponent.name}`;
  } else if (passed && setup.kind === "petualangan" && setup.level < LEVELS.length - 1) {
    next = () => prepare({ kind: "petualangan", level: setup.level + 1 });
    nextLabel = "Arena Berikutnya";
  }
  const home = () => go(setup.kind === "tantangan" ? "challenge" : setup.kind === "petualangan" ? "adventure" : "modes");

  if (setup.kind === "tutorial") return null;

  return (
    <Modal title={title}>
      {solo ? (
        <>
          <div className="flex justify-center">
            <Stars value={level ? (passed ? levelStars(mine.shotsLeft) : 0) : soloStars(mine.score)} size="size-12 short:size-8" />
          </div>
          <p className="font-display mt-1 text-5xl text-[#e8650c] short:text-3xl">{mine.score} poin</p>
          <p className="text-sm font-bold text-wood/75">
            {mine.collected} kelereng dalam {match.shotsTaken} sentilan
          </p>
          <p className="text-sm font-extrabold text-wood">
            {level ? (passed ? `Target ${level.goal} poin tercapai.` : `Target ${level.goal} poin. Coba lagi!`) : newRecord ? "🎉 Rekor baru!" : `Rekor: ${bestSolo} poin`}
          </p>
        </>
      ) : (
        <>
          <div className="flex justify-center gap-4">
            {match.players.map((player, i) => (
              <div key={i} className={`flex-1 rounded-2xl p-3 short:p-1.5 ${winner === i ? "bg-[#ffe29a]" : "bg-white/70"}`}>
                <p className="font-bold text-wood">{i === mySeat ? "Kamu" : names[i]}</p>
                <p className="font-display text-4xl text-[#e8650c] short:text-2xl">{player.score}</p>
                <p className="text-xs font-semibold text-wood/70">{player.collected} kelereng</p>
              </div>
            ))}
          </div>
          {setup.kind === "tantangan" && !beat && (
            <p className="mt-2 text-sm font-extrabold text-wood">Harus menang untuk membuka lawan berikutnya.</p>
          )}
          {beat && setup.kind === "tantangan" && setup.opponent === FINAL_BOSS.id && (
            <p className="mt-2 flex items-center justify-center gap-2 text-sm font-extrabold text-wood">
              <Trophy className="size-5 fill-[#ffc107] text-[#a86b00]" />
              {setup.impossible ? "Penghargaan: Legenda Impossible!" : "Penakluk Rudi Kaluang! Mode Impossible terbuka."}
            </p>
          )}
          {beat && countsForHall(setup) && (ranked ? <HallStatus /> : <p className="mt-2 text-xs font-bold text-wood/70">Pertandingan ini tidak tercatat di Hall of Fame.</p>)}
        </>
      )}
      <div className="mt-4 flex flex-col gap-2 short:mt-2 short:flex-row">
        {next && (
          <Button variant="primary" className="short:flex-1" onClick={next}>
            <Play className="size-5 fill-current" /> {nextLabel}
          </Button>
        )}
        {online ? (
          <Button variant="green" className="short:flex-1" disabled={me?.ready} onClick={() => (alone ? leaveRoom("lobby") : setReady(true))}>
            <RotateCcw className="size-5" /> {alone ? "Cari Lawan Lagi" : me?.ready ? "Menunggu lawan…" : "Main Lagi"}
          </Button>
        ) : (
          <Button variant="green" className="short:flex-1" onClick={() => void beginMatch(setup)}>
            <RotateCcw className="size-5" /> {(level && !passed) || (setup.kind === "tantangan" && !beat) ? "Ulangi" : "Main Lagi"}
          </Button>
        )}
        <Button className="short:flex-1" onClick={() => (online ? leaveRoom() : home())}>
          <Home className="size-5" /> {online ? "Keluar" : "Kembali"}
        </Button>
      </div>
    </Modal>
  );
}
