"use client";

import { Lock, Play } from "lucide-react";
import { Panel } from "@/components/ui/Panel";
import { GAMES } from "@/config/games";
import { playClick, unlockAudio } from "@/lib/audio";
import { useGame } from "@/store/game";

export function SelectGame() {
  const go = useGame((s) => s.go);
  return (
    <Panel title="Pilih Permainan" onBack={() => go("menu")}>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {GAMES.map((game) => (
          <button
            key={game.id}
            type="button"
            disabled={!game.playable}
            onClick={() => {
              unlockAudio();
              playClick();
              go("setup");
            }}
            className="group relative flex flex-col overflow-hidden rounded-2xl border-2 border-[#e0c28c] bg-white text-left shadow-md transition enabled:hover:-translate-y-1 enabled:hover:shadow-xl disabled:cursor-not-allowed"
          >
            <span className="grid h-20 place-items-center text-4xl short:h-14" style={{ background: `${game.color}${game.playable ? "" : "66"}` }}>
              {game.emoji}
            </span>
            <span className="flex flex-1 flex-col gap-1 p-3">
              <span className="font-display text-lg text-wood">{game.name}</span>
              <span className="text-xs leading-snug font-semibold text-wood/70">{game.description}</span>
              <span
                className={`mt-auto flex w-fit items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-extrabold ${
                  game.playable ? "bg-[#2e9b4e] text-white" : "bg-wood/15 text-wood/70"
                }`}
              >
                {game.playable ? <Play className="size-3 fill-current" /> : <Lock className="size-3" />}
                {game.playable ? "MAIN" : "SEGERA HADIR"}
              </span>
            </span>
          </button>
        ))}
      </div>
    </Panel>
  );
}
