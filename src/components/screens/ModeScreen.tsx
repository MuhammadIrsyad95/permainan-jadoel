"use client";

import { Flame, Lock, Map, Target, Users } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { Panel } from "@/components/ui/Panel";
import { LEVELS } from "@/config/adventure";
import { FEATURES } from "@/config/features";
import { OPPONENTS } from "@/config/opponents";
import { playClick, unlockAudio } from "@/lib/audio";
import { useGame } from "@/store/game";
import { useOnline } from "@/store/online";
import { useProgress } from "@/store/progress";

function ModeCard({
  title,
  text,
  status,
  color,
  icon,
  onClick,
}: {
  title: string;
  text: string;
  status: string;
  color: string;
  icon: ReactNode;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      disabled={!onClick}
      onClick={() => {
        unlockAudio();
        playClick();
        onClick?.();
      }}
      className="group flex flex-col overflow-hidden rounded-2xl border-3 border-[#c79550] bg-white text-left shadow-md transition enabled:hover:-translate-y-1 enabled:hover:shadow-xl disabled:cursor-default disabled:opacity-70"
    >
      <span className="grid h-24 place-items-center text-white short:h-14" style={{ background: color }}>
        {icon}
      </span>
      <span className="flex flex-1 flex-col gap-1 p-3 short:p-2">
        <span className="font-display text-lg leading-tight text-wood">{title}</span>
        <span className="text-xs leading-snug font-semibold text-wood/70">{text}</span>
        <span className="mt-auto w-fit rounded-full bg-[#fff0cc] px-2 py-0.5 text-[11px] font-extrabold text-wood">{status}</span>
      </span>
    </button>
  );
}

export function ModeScreen() {
  const go = useGame((s) => s.go);
  const prepare = useGame((s) => s.prepare);
  const beaten = useProgress((s) => s.beaten);
  const done = useProgress((s) => s.stars.filter((v) => v > 0).length);

  return (
    <Panel title="Kelereng" onBack={() => go("select")}>
      <div className="grid gap-3 sm:grid-cols-3">
        <ModeCard
          title="Tantangan Para Jagoan"
          text="Kalahkan sepuluh jagoan kampung, satu per satu."
          status={`${beaten}/${OPPONENTS.length} dikalahkan`}
          color="linear-gradient(160deg,#f2761b,#b3261e)"
          icon={<Flame className="size-10" />}
          onClick={() => go("challenge")}
        />
        <ModeCard
          title="Petualangan"
          text="Jelajahi lima arena dari Guci sampai Lapau Omde."
          status={`${done}/${LEVELS.length} arena selesai`}
          color="linear-gradient(160deg,#43a047,#1b5e20)"
          icon={<Map className="size-10" />}
          onClick={() => go("adventure")}
        />
        {FEATURES.onlineVs ? (
          <ModeCard
            title="VS Teman"
            text="Adu kelereng 1 lawan 1 lewat internet."
            status="Online 1v1"
            color="linear-gradient(160deg,#1e88e5,#0d47a1)"
            icon={<Users className="size-10" />}
            onClick={() => {
              useOnline.setState({ game: "kelereng", invite: "", error: "" });
              go("lobby");
            }}
          />
        ) : (
          <ModeCard
            title="VS Teman"
            text="Adu kelereng dengan teman dari rumah masing-masing."
            status="COMING SOON"
            color="linear-gradient(160deg,#90a4ae,#546e7a)"
            icon={<Lock className="size-10" />}
          />
        )}
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
        <Button onClick={() => prepare({ kind: "latihan", versus: false })}>
          <Target className="size-5" /> Latihan Bebas
        </Button>
        <Button onClick={() => useGame.getState().startMatch({ kind: "tutorial" })}>Tutorial</Button>
      </div>
    </Panel>
  );
}
