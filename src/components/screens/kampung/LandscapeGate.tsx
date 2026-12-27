"use client";

/** Over the village on an upright phone: turn it first. The world holds still meanwhile. */
import { RotateCw, Smartphone } from "lucide-react";
import { useEffect } from "react";
import { Button } from "@/components/ui/Button";
import { useIsPortrait, useIsTouch } from "@/hooks/useDevice";
import { lockLandscape, releaseLandscape } from "@/lib/landscape";
import { useGame } from "@/store/game";
import { kampungView } from "@/store/kampung";

export function LandscapeGate() {
  const touch = useIsTouch();
  const portrait = useIsPortrait();
  const turned = touch && portrait;

  // Leaving the village frees the screen again for the other games.
  useEffect(() => releaseLandscape, []);
  useEffect(() => {
    kampungView.turned = turned;
    return () => {
      kampungView.turned = false;
    };
  }, [turned]);

  if (!turned) return null;
  return (
    <div
      data-testid="kampung-rotate"
      role="alertdialog"
      aria-label="Putar HP kamu ke posisi landscape"
      className="safe-area absolute inset-0 z-50 flex flex-col items-center justify-center gap-6 bg-[#0f0b08] p-6 text-center text-white"
    >
      <div className="relative grid size-40 place-items-center" aria-hidden>
        <RotateCw className="absolute size-40 text-[#f58a21]/60" strokeWidth={1} />
        <Smartphone className="size-20 animate-[turn-phone_2.2s_ease-in-out_infinite] text-[#ffc94d] motion-reduce:-rotate-90 motion-reduce:animate-none" strokeWidth={1.4} />
      </div>
      <p className="font-display max-w-xs text-2xl leading-tight">PUTAR HP KAMU KE POSISI LANDSCAPE</p>
      <p className="max-w-xs text-sm font-semibold text-white/70">INYIAK HARIMAU dimainkan mendatar. Kalau layar tidak ikut berputar, matikan kunci rotasi di HP.</p>
      <div className="flex flex-col gap-2">
        <Button variant="primary" onClick={() => void lockLandscape()}>
          Layar penuh &amp; putar
        </Button>
        <Button variant="ghost" onClick={() => useGame.getState().go("menu")}>
          Kembali ke menu
        </Button>
      </div>
    </div>
  );
}
