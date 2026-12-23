"use client";

import { Lock, Play, Users } from "lucide-react";
import { Panel } from "@/components/ui/Panel";
import { GAMES } from "@/config/games";
import { playClick, unlockAudio } from "@/lib/audio";
import { useGame } from "@/store/game";
import { useOnline } from "@/store/online";

const ACTION = "flex items-center justify-center gap-1 rounded-xl px-2 py-1.5 text-xs font-extrabold text-white transition hover:brightness-110";

export function SelectGame() {
  const go = useGame((s) => s.go);
  const press = (action: () => void) => () => {
    unlockAudio();
    playClick();
    action();
  };

  return (
    <Panel title="Pilih Permainan" onBack={() => go("menu")}>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {GAMES.map((game) => {
          const available = game.solo || game.online;
          return (
            <article key={game.id} className="flex flex-col overflow-hidden rounded-2xl border-2 border-[#e0c28c] bg-white shadow-md">
              <span className="grid h-20 place-items-center text-4xl short:h-14" style={{ background: `${game.color}${available ? "" : "66"}` }}>
                {game.emoji}
              </span>
              <div className="flex flex-1 flex-col gap-1 p-3">
                <h3 className="font-display text-lg text-wood">{game.name}</h3>
                <p className="mb-1 text-xs leading-snug font-semibold text-wood/70">{game.description}</p>
                <div className="mt-auto flex flex-col gap-1.5">
                  {game.solo && (
                    <button type="button" className={`${ACTION} bg-[#2e9b4e]`} onClick={press(() => go("setup"))}>
                      <Play className="size-3 fill-current" /> Main Sendiri
                    </button>
                  )}
                  {game.online && (
                    <button
                      type="button"
                      className={`${ACTION} bg-[#1e88e5]`}
                      onClick={press(() => {
                        useOnline.setState({ game: game.online!.key, invite: "", error: "" });
                        go("lobby");
                      })}
                    >
                      <Users className="size-3" /> {game.online.label}
                    </button>
                  )}
                  {!available && (
                    <span className="flex w-fit items-center gap-1 rounded-full bg-wood/15 px-2 py-0.5 text-[11px] font-extrabold text-wood/70">
                      <Lock className="size-3" /> SEGERA HADIR
                    </span>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </Panel>
  );
}
