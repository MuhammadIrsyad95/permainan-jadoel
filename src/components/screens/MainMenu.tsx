"use client";

import { Crown, Info, Maximize, Play, Settings, Shirt } from "lucide-react";
import { useRef } from "react";
import { AccountBar } from "@/components/screens/AccountUi";
import { Button, IconButton } from "@/components/ui/Button";
import { menuView } from "@/game/controls/controlState";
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
  const drag = useRef<{ id: number; x: number } | null>(null);
  const release = () => {
    drag.current = null;
  };

  return (
    // Dragging sideways anywhere but on a button turns the village; up and down still scrolls.
    <div
      className="safe-area absolute inset-0 cursor-grab touch-pan-y overflow-y-auto bg-gradient-to-r from-black/35 via-black/5 to-transparent select-none active:cursor-grabbing"
      onPointerDown={(e) => {
        if (e.button !== 0 || (e.target as HTMLElement).closest("button, a, input")) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { id: e.pointerId, x: e.clientX };
      }}
      onPointerMove={(e) => {
        if (drag.current?.id !== e.pointerId) return;
        // A swipe across the whole screen is about three quarters of a turn.
        menuView.spin -= ((e.clientX - drag.current.x) / window.innerWidth) * Math.PI * 1.5;
        drag.current.x = e.clientX;
      }}
      onPointerUp={release}
      onPointerCancel={release}
    >
      <div className="flex min-h-full flex-col items-center justify-center gap-5 p-4 landscape:items-start landscape:pl-[6vw] short:gap-2">
        <Logo />
        <nav className="animate-rise flex w-full max-w-xs flex-col gap-2.5 short:max-w-md short:flex-row short:flex-wrap">
          <Button variant="primary" className="py-4 text-2xl short:w-full short:py-2" onClick={() => go("select")}>
            <Play className="size-7 fill-current" /> MAIN GAME
          </Button>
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
