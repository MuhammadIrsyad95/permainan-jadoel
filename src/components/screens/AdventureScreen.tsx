"use client";

import { Lock, Star } from "lucide-react";
import { Panel } from "@/components/ui/Panel";
import { LEVELS } from "@/config/adventure";
import { STAGES } from "@/config/stages";
import { playClick, unlockAudio } from "@/lib/audio";
import { useGame } from "@/store/game";
import { levelUnlocked, useProgress } from "@/store/progress";

const COLORS = ["#c98d62", "#7d8f43", "#c0503a", "#d9a441", "#6d4c7d"];

export function Stars({ value, size = "size-4" }: { value: number; size?: string }) {
  return (
    <span className="flex gap-0.5" aria-label={`${value} dari 3 bintang`}>
      {[1, 2, 3].map((i) => (
        <Star key={i} className={`${size} ${i <= value ? "fill-[#ffc107] text-[#e08e00]" : "text-wood/25"}`} />
      ))}
    </span>
  );
}

export function AdventureScreen() {
  const go = useGame((s) => s.go);
  const prepare = useGame((s) => s.prepare);
  const stars = useProgress((s) => s.stars);
  const done = stars.filter((v) => v > 0).length;

  return (
    <Panel title="Petualangan" onBack={() => go("modes")}>
      <p className="mb-2 text-sm font-extrabold text-wood/75">
        Progres: {done}/{LEVELS.length} arena selesai
      </p>
      <ol className="flex flex-col gap-2">
        {LEVELS.map((level, index) => {
          const open = levelUnlocked(stars, index);
          return (
            <li key={level.stage}>
              <button
                type="button"
                disabled={!open}
                data-testid={`level-${level.stage}`}
                onClick={() => {
                  unlockAudio();
                  playClick();
                  prepare({ kind: "petualangan", level: index });
                }}
                className="flex w-full items-stretch overflow-hidden rounded-2xl border-3 border-[#e0c28c] bg-white text-left transition enabled:hover:-translate-y-0.5 disabled:cursor-default disabled:opacity-60"
              >
                <span className="grid w-16 shrink-0 place-items-center text-white" style={{ background: COLORS[index] }}>
                  {open ? <span className="font-display text-3xl">{index + 1}</span> : <Lock className="size-6" />}
                </span>
                <span className="flex-1 p-2.5">
                  <span className="font-display flex items-center justify-between gap-2 text-lg text-wood">
                    {STAGES[level.stage].name}
                    <Stars value={stars[index]} />
                  </span>
                  <span className="block text-xs font-semibold text-wood/70">{level.story}</span>
                  <span className="mt-1 block text-[11px] font-extrabold text-[#c4572f]">
                    Target {level.goal} poin · {level.shots} sentilan · {level.features.join(" · ")}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </Panel>
  );
}
