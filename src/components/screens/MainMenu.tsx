"use client";

import { Crown, Gamepad2, Info, Maximize, Play, Settings, Shirt } from "lucide-react";
import { AccountBar } from "@/components/screens/AccountUi";
import { Button, IconButton } from "@/components/ui/Button";
import { FEATURES } from "@/config/features";
import { useFullscreen } from "@/hooks/useDevice";
import { useGame } from "@/store/game";

export function Logo() {
  return (
    <div className="animate-rise text-center select-none">
      <p className="logo-small font-display">PERMAINAN</p>
      <h1 className="logo-big font-display">JADOEL</h1>
      <p className="mx-auto mt-2 w-fit rounded-full bg-[#5d3a22]/90 px-4 py-1 text-xs font-bold text-[#fff3d6] shadow-lg sm:text-sm">
        Permainan Masa Kecil, Hidup Kembali.
      </p>
    </div>
  );
}

export function MainMenu() {
  const go = useGame((s) => s.go);
  const fullscreen = useFullscreen();

  return (
    <div className="safe-area absolute inset-0 overflow-y-auto bg-gradient-to-r from-black/35 via-black/5 to-transparent">
      <div className="flex min-h-full flex-col items-center justify-center gap-5 p-4 landscape:items-start landscape:pl-[6vw] short:gap-2">
        <Logo />
        <nav className="animate-rise flex w-full max-w-xs flex-col gap-2.5 short:max-w-md short:flex-row short:flex-wrap">
          <Button variant="primary" className="py-3 text-xl short:w-full short:py-1.5" onClick={() => go("modes")}>
            <Play className="size-6 fill-current" /> Main Kelereng
          </Button>
          {FEATURES.otherGames && (
            <Button className="short:flex-1" onClick={() => go("select")}>
              <Gamepad2 className="size-5" /> Pilih Permainan
            </Button>
          )}
          <Button className="short:flex-1" onClick={() => go("hall")}>
            <Crown className="size-5" /> Hall of Fame
          </Button>
          <Button className="short:flex-1" onClick={() => go("character")}>
            <Shirt className="size-5" /> Karakter
          </Button>
          <Button className="short:flex-1" onClick={() => go("settings")}>
            <Settings className="size-5" /> Pengaturan
          </Button>
          <Button className="short:flex-1" onClick={() => go("about")}>
            <Info className="size-5" /> Tentang &amp; Credits
          </Button>
        </nav>
        <AccountBar />
        <button type="button" onClick={() => go("about")} className="rounded-full bg-black/35 px-3 py-1 text-xs font-bold text-white">
          Dibuat oleh: Muhammad Irsyad
        </button>
      </div>
      {fullscreen.supported && (
        <IconButton label="Layar penuh" className="absolute top-4 right-4" onClick={fullscreen.toggle}>
          <Maximize className="size-5" />
        </IconButton>
      )}
    </div>
  );
}
