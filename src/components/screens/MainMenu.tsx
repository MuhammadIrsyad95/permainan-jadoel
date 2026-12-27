"use client";

/** The first page: the village as the main game, the others as small cards, the player's own things below. */
import { Crown, Info, Lock, Maximize, Play, Settings, Shirt } from "lucide-react";
import Image from "next/image";
import { useRef } from "react";
import { AccountBar } from "@/components/screens/AccountUi";
import { Button, IconButton } from "@/components/ui/Button";
import { InyiakMark, InyiakTitle } from "@/components/ui/InyiakLogo";
import { menuView } from "@/game/controls/controlState";
import { useFullscreen } from "@/hooks/useDevice";
import { playClick, unlockAudio } from "@/lib/audio";
import { useGame, type Screen } from "@/store/game";

interface Card {
  id: string;
  title: string;
  image: string;
  screen: Screen;
}

const OTHERS: readonly Card[] = [
  { id: "kelereng", title: "Kelereng", image: "/games/kelereng.jpg", screen: "modes" },
  { id: "parok", title: "Parok-Parok", image: "/games/parok.jpg", screen: "parok" },
];

const SMALL = "launcher-card flex h-full w-full flex-col overflow-hidden rounded-2xl border text-left shadow-lg";
const PICTURE = "relative block aspect-video w-full overflow-hidden";
const NAME = "block px-2 py-1.5 font-display text-sm leading-tight sm:px-3 sm:text-base";
const NAV = "!text-sm short:!py-1";

/** The first page, laid out like a game launcher: the village fills it, the older games sit below. */
export function MainMenu() {
  const go = useGame((s) => s.go);
  const fullscreen = useFullscreen();
  const drag = useRef<{ id: number; x: number } | null>(null);
  const release = () => {
    drag.current = null;
  };
  const play = (screen: Screen) => {
    unlockAudio();
    playClick();
    go(screen);
  };

  return (
    // Dragging sideways anywhere but on a card or button turns the village; up and down still scrolls.
    <div
      className="safe-area absolute inset-0 cursor-grab touch-pan-y overflow-y-auto bg-gradient-to-b from-[#0f0b08]/85 via-[#17110c]/75 to-[#0f0b08]/90 text-white select-none active:cursor-grabbing"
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
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 p-3 sm:p-6 short:gap-3 short:p-2">
        <header className="flex items-center justify-between gap-3">
          <p className="font-display text-lg leading-none tracking-wide sm:text-2xl">
            PERMAINAN <span className="text-[#ffb53d]">JADOEL</span>
          </p>
          {fullscreen.supported && (
            <IconButton label="Layar penuh" onClick={fullscreen.toggle}>
              <Maximize className="size-5" />
            </IconButton>
          )}
        </header>

        <section
          aria-labelledby="hero-title"
          className="animate-rise relative isolate flex min-h-[min(34rem,68dvh)] shrink-0 flex-col justify-end overflow-hidden rounded-3xl border border-white/15 shadow-2xl short:min-h-[calc(100dvh-4.5rem)]"
        >
          <Image src="/games/kampung-hero.jpg" alt="" fill loading="eager" fetchPriority="high" sizes="(min-width: 1152px) 1104px, 180vw" className="-z-20 object-cover brightness-[0.8] contrast-[1.15] saturate-[1.1]" />
          {/* Cover treatment over the game's own picture: dusk in the corners and a tiger's amber low down. */}
          <span className="absolute inset-0 -z-10 bg-[radial-gradient(120%_90%_at_60%_30%,transparent_35%,rgb(10_5_0/0.75))]" />
          <span className="absolute inset-0 -z-10 bg-[radial-gradient(60%_55%_at_12%_100%,rgb(255_128_20/0.35),transparent_70%)] mix-blend-screen" />
          <span className="absolute inset-0 -z-10 bg-gradient-to-t from-black/90 via-black/40 to-transparent" />
          <span className="absolute inset-0 -z-10 hidden bg-gradient-to-r from-black/70 via-black/20 to-transparent sm:block" />
          <div className="flex max-w-2xl flex-col items-start gap-3 p-5 sm:p-10 short:gap-1.5 short:p-4">
            <span className="flex items-center gap-2">
              <InyiakMark className="size-10 sm:size-14 short:size-8" />
              <span className="rounded-full bg-[#f58a21] px-3 py-1 text-xs font-extrabold tracking-widest">GAME UTAMA</span>
            </span>
            <h1 id="hero-title">
              <InyiakTitle className="text-5xl sm:text-7xl lg:text-8xl short:text-4xl" />
            </h1>
            <p className="text-xs font-extrabold tracking-[0.3em] text-[#ffc94d] uppercase sm:text-sm">Guguak Tinggi · Sumatera Barat</p>
            <p className="max-w-md text-sm font-semibold text-white/90 drop-shadow sm:text-base short:text-xs">
              Aksi open-world 3D. Gen harimau bangkit di kampung Minangkabau: melompat melewati atap, meluncur di atas sawah, dan menjaga warga.
            </p>
            <button
              type="button"
              data-testid="game-kampung"
              onClick={() => play("kampung")}
              className="mt-1 flex w-full items-center justify-center gap-2 rounded-2xl border-b-4 border-[#a84a0a] bg-gradient-to-b from-[#ffb53d] to-[#f2761b] px-10 py-3 font-display text-xl shadow-xl transition hover:brightness-110 active:translate-y-0.5 active:border-b-2 sm:w-auto sm:text-2xl short:py-1.5 short:text-lg"
            >
              <Play className="size-5 fill-current" /> MULAI BERMAIN
            </button>
          </div>
        </section>

        <section aria-labelledby="others-title" className="flex flex-col gap-2">
          <h2 id="others-title" className="font-display text-sm tracking-widest text-white/70">
            GAME LAINNYA
          </h2>
          <ul className="grid grid-cols-3 gap-2 sm:max-w-2xl sm:gap-3">
            {OTHERS.map((card) => (
              <li key={card.id}>
                <button type="button" data-testid={`game-${card.id}`} onClick={() => play(card.screen)} className={`${SMALL} group border-white/15 bg-[#241a12]/90 hover:border-[#ffb53d]`}>
                  <span className={PICTURE}>
                    <Image
                      src={card.image}
                      alt=""
                      fill
                      loading="eager"
                      sizes="(min-width: 640px) 220px, 33vw"
                      className="object-cover transition-transform duration-500 group-hover:scale-110 motion-reduce:transform-none"
                    />
                  </span>
                  <span className={NAME}>{card.title}</span>
                </button>
              </li>
            ))}
            <li>
              <div aria-disabled="true" className={`${SMALL} border-dashed border-white/30 bg-black/40 text-white/60`}>
                <span className={`${PICTURE} grid place-items-center bg-white/5`}>
                  <Lock className="size-6" />
                </span>
                <span className={NAME}>Segera Hadir</span>
              </div>
            </li>
          </ul>
        </section>

        <footer className="flex flex-col items-center gap-3 border-t border-white/10 pt-4 short:gap-2 short:pt-2">
          <nav aria-label="Menu" className="flex flex-wrap justify-center gap-2 short:gap-1.5">
            <Button className={NAV} onClick={() => go("hall")}>
              <Crown className="size-4" /> Hall of Fame
            </Button>
            <Button className={NAV} onClick={() => go("character")}>
              <Shirt className="size-4" /> Karakter
            </Button>
            <Button className={NAV} onClick={() => go("settings")}>
              <Settings className="size-4" /> Pengaturan
            </Button>
            <Button className={NAV} onClick={() => go("about")}>
              <Info className="size-4" /> Tentang &amp; Credits
            </Button>
          </nav>
          <AccountBar />
          <button type="button" onClick={() => go("about")} className="rounded-full px-3 py-1 text-xs font-bold text-white/70">
            Dibuat oleh: Muhammad Irsyad
          </button>
        </footer>
      </div>
    </div>
  );
}
