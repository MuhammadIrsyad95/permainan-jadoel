"use client";

import Image from "next/image";
import { Lock } from "lucide-react";
import { Panel } from "@/components/ui/Panel";
import { playClick, unlockAudio } from "@/lib/audio";
import { useGame, type Screen } from "@/store/game";

const CARDS: readonly { title: string; text: string; image: string; screen: Screen }[] = [
  { title: "KELERENG", text: "Adu ketangkasan dan jadilah jagoan kelereng!", image: "/games/kelereng.jpg", screen: "modes" },
  { title: "PAROK-PAROK", text: "Lempar kolok dan rebut kartu lawan!", image: "/games/parok.jpg", screen: "parok" },
];

const CARD = "flex flex-col overflow-hidden rounded-2xl border-3 text-left shadow-md";
const PICTURE = "relative block aspect-video w-full short:aspect-[2/1]";

/** MAIN GAME: the games as big pictures. */
export function GamePicker() {
  const go = useGame((s) => s.go);
  return (
    <Panel title="Pilih Permainan" onBack={() => go("menu")}>
      <button
        type="button"
        data-testid="game-kampung"
        onClick={() => {
          unlockAudio();
          playClick();
          go("kampung");
        }}
        className={`${CARD} mb-3 w-full border-[#f58a21] bg-white transition hover:-translate-y-1 hover:shadow-xl active:translate-y-0 active:brightness-95 sm:flex-row`}
      >
        <span className="relative block aspect-video w-full shrink-0 sm:w-1/2 short:aspect-[2.6/1]">
          <Image src="/games/kampung.jpg" alt="" fill sizes="(min-width: 640px) 380px, 100vw" className="object-cover" />
        </span>
        <span className="flex flex-1 flex-col justify-center gap-1 p-4 short:p-2">
          <span className="w-fit rounded-full bg-[#f58a21] px-2 py-0.5 text-[11px] font-extrabold text-white">GAME UTAMA</span>
          <span className="font-display text-2xl leading-tight text-wood short:text-lg">PETUALANGAN GUGUAK TINGGI</span>
          <span className="text-xs leading-snug font-semibold text-wood/70">Jelajahi kampung, bantu warga, dan temukan permainan lama.</span>
        </span>
      </button>
      <div className="grid gap-3 sm:grid-cols-3 short:grid-cols-3">
        {CARDS.map((card) => (
          <button
            key={card.title}
            type="button"
            onClick={() => {
              unlockAudio();
              playClick();
              go(card.screen);
            }}
            className={`${CARD} border-[#c79550] bg-white transition hover:-translate-y-1 hover:shadow-xl active:translate-y-0 active:brightness-95`}
          >
            <span className={PICTURE}>
              <Image src={card.image} alt="" fill sizes="(min-width: 640px) 240px, 100vw" className="object-cover" />
            </span>
            <span className="flex flex-1 flex-col gap-1 p-3 short:p-2">
              <span className="font-display text-xl leading-tight text-wood short:text-base">{card.title}</span>
              <span className="text-xs leading-snug font-semibold text-wood/70">{card.text}</span>
            </span>
          </button>
        ))}
        <div aria-disabled="true" className={`${CARD} border-dashed border-[#c79550]/70 bg-[#fff0cc]/70`}>
          <span className={`${PICTURE} grid place-items-center bg-gradient-to-br from-[#b9a48a] to-[#8a735b] text-white`}>
            <Lock className="size-10" />
          </span>
          <span className="flex flex-1 flex-col gap-1 p-3 short:p-2">
            <span className="font-display text-xl leading-tight text-wood/70 short:text-base">GAME LAINNYA</span>
            <span className="w-fit rounded-full bg-wood/15 px-2 py-0.5 text-[11px] font-extrabold text-wood/70">COMING SOON</span>
          </span>
        </div>
      </div>
    </Panel>
  );
}
