"use client";

/** Covers the village until it is complete, so it is never seen half made. */
import Image from "next/image";
import { useEffect } from "react";
import { useVillageLoad, villageLeft, villageShown } from "@/store/villageLoad";

/** Never leave anyone behind the cover for good. */
const GIVE_UP_MS = 45_000;

export function VillageLoading() {
  const { at, step, done } = useVillageLoad();
  useEffect(() => {
    const timer = setTimeout(villageShown, GIVE_UP_MS);
    return () => {
      clearTimeout(timer);
      villageLeft();
    };
  }, []);

  return (
    <div
      data-testid="village-loading"
      aria-hidden={done}
      className={`absolute inset-0 z-40 flex flex-col justify-end overflow-hidden bg-[#0f0b08] text-white transition-opacity duration-500 ${done ? "pointer-events-none opacity-0" : "opacity-100"}`}
    >
      <Image src="/games/kampung-hero.jpg" alt="" fill loading="eager" sizes="(min-width: 1152px) 1104px, 180vw" className="object-cover opacity-70" />
      <div className="relative flex flex-col gap-2 bg-gradient-to-t from-black/90 to-transparent p-6 pt-20 sm:p-10 short:p-4">
        <p className="font-display text-2xl sm:text-4xl">PETUALANGAN GUGUAK TINGGI</p>
        <p role="status" className="flex items-center justify-between gap-3 text-sm font-bold text-white/90">
          <span className="animate-pulse">{step}</span>
          <span>{Math.round(at * 100)}%</span>
        </p>
        <div role="progressbar" aria-label="Memuat kampung" aria-valuenow={Math.round(at * 100)} aria-valuemin={0} aria-valuemax={100} className="h-2 overflow-hidden rounded-full bg-white/20">
          <div className="h-full origin-left bg-gradient-to-r from-[#ffb53d] to-[#f2761b] transition-transform duration-300" style={{ transform: `scaleX(${at})` }} />
        </div>
      </div>
    </div>
  );
}
