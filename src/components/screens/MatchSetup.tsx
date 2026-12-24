"use client";

import { Play } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Panel, Segmented } from "@/components/ui/Panel";
import { LEVELS } from "@/config/adventure";
import { SHOOTERS } from "@/config/marbles";
import { getOpponent } from "@/config/opponents";
import { STAGES } from "@/config/stages";
import { SHOTS_PER_PLAYER } from "@/game/marble/rules";
import { useIsTouch } from "@/hooks/useDevice";
import { beginMatch, countsForHall } from "@/lib/begin";
import { CHALLENGE_SHOTS, type GameSetup } from "@/shared/kelereng/setup";
import { useGame } from "@/store/game";
import { useProgress } from "@/store/progress";
import { useSettings } from "@/store/settings";
import { Portrait } from "./ChallengeScreen";
import { Modal } from "./Overlays";

function Pips({ label, value }: { label: string; value: number }) {
  return (
    <span className="flex items-center justify-between gap-1 text-[10px] font-extrabold text-wood/70 uppercase">
      {label}
      <span className="flex gap-0.5">
        {[1, 2, 3, 4, 5].map((i) => (
          <i key={i} className={`size-1.5 rounded-full ${i <= value ? "bg-[#f58a21]" : "bg-wood/15"}`} />
        ))}
      </span>
    </span>
  );
}

export function ShooterPicker() {
  const shooter = useSettings((s) => s.shooter);
  const set = useSettings((s) => s.set);
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {SHOOTERS.map((spec) => (
        <button
          key={spec.id}
          type="button"
          aria-pressed={spec.id === shooter}
          onClick={() => set({ shooter: spec.id })}
          className={`flex flex-col gap-1 rounded-2xl border-3 p-2.5 text-left transition ${
            spec.id === shooter ? "border-[#f58a21] bg-white shadow-lg" : "border-transparent bg-white/55 hover:bg-white"
          }`}
        >
          <span
            className="mx-auto size-12 rounded-full shadow-[inset_-6px_-8px_14px_rgba(0,0,0,.35),0_6px_8px_rgba(0,0,0,.2)] short:size-9"
            style={{
              background: `radial-gradient(circle at 32% 28%, #fff 0 8%, transparent 20%), linear-gradient(135deg, ${spec.look.base} 35%, ${spec.look.swirl} 48%, ${spec.look.accent} 62%, ${spec.look.base} 75%)`,
            }}
          />
          <span className="font-display text-center text-sm text-wood">{spec.name}</span>
          <span className="text-center text-[11px] leading-tight font-semibold text-wood/65 short:hidden">{spec.blurb}</span>
          <Pips label="Laju" value={spec.stats.tenaga} />
          <Pips label="Berat" value={spec.stats.berat} />
        </button>
      ))}
    </div>
  );
}

function Briefing({ setup }: { setup: GameSetup }) {
  if (setup.kind === "tantangan") {
    const opponent = getOpponent(setup.opponent);
    return (
      <div className={`rounded-2xl p-3 ${setup.impossible ? "bg-[#2b1636] text-[#ffe9bd]" : "bg-white text-wood"}`}>
        <div className="flex items-center gap-3">
          <Portrait opponent={opponent} size="size-16" />
          <div className="flex-1">
            <p className="font-display text-lg leading-tight">
              {opponent.name}
              {setup.impossible && " · IMPOSSIBLE"}
            </p>
            <p className="text-xs font-semibold opacity-80">{opponent.style}</p>
          </div>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-x-4 sm:grid-cols-3 [&_span]:text-inherit">
          {Object.entries(opponent.skills).map(([name, value]) => (
            <Pips key={name} label={name} value={setup.impossible ? 5 : value} />
          ))}
        </div>
        <p className="mt-2 text-xs font-bold opacity-80">
          {CHALLENGE_SHOTS} sentilan per pemain. Poin lebih banyak menang; seri harus diulang. Waktu membidikmu 4 menit sampai Magrib.
        </p>
        {countsForHall(setup) && <p className="text-xs font-extrabold text-[#e8650c]">Kemenangan tercatat di Hall of Fame (perlu akun tersambung).</p>}
      </div>
    );
  }
  if (setup.kind === "petualangan") {
    const level = LEVELS[setup.level];
    return (
      <div className="rounded-2xl bg-white p-3 text-wood">
        <p className="font-display text-lg">
          Level {setup.level + 1}: {STAGES[level.stage].name}
        </p>
        <p className="text-xs font-semibold opacity-80">{level.story}</p>
        <p className="mt-1 text-xs font-extrabold text-[#c4572f]">
          Kumpulkan {level.goal} poin dalam {level.shots} sentilan. {level.features.join(" · ")}.
        </p>
      </div>
    );
  }
  return null;
}

export function MatchSetup() {
  const go = useGame((s) => s.go);
  const setup = useGame((s) => s.setup);
  const prepare = useGame((s) => s.prepare);
  const startMatch = useGame((s) => s.startMatch);
  const bestSolo = useSettings((s) => s.bestSolo);
  const tutorialDone = useProgress((s) => s.tutorialDone);
  const touch = useIsTouch();
  const [offer, setOffer] = useState(false);
  const [busy, setBusy] = useState(false);

  const back = setup.kind === "tantangan" ? "challenge" : setup.kind === "petualangan" ? "adventure" : "modes";
  const title = setup.kind === "latihan" ? "Latihan Bebas" : setup.kind === "petualangan" ? "Petualangan" : "Tantangan";

  const start = () => {
    setBusy(true);
    void beginMatch(setup);
  };

  return (
    <>
      <Panel
        title={title}
        onBack={() => go(back)}
        footer={
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-extrabold text-wood/70">{setup.kind === "latihan" ? `Rekor latihan: ${bestSolo} poin` : ""}</span>
            <Button variant="green" className="px-8 text-lg" disabled={busy} onClick={() => (tutorialDone ? start() : setOffer(true))}>
              <Play className="size-5 fill-current" /> {busy ? "Menyiapkan…" : "Mulai Main"}
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-4">
          <Briefing setup={setup} />
          <div>
            <h3 className="font-display mb-2 text-wood">Pilih gacoanmu</h3>
            <ShooterPicker />
          </div>

          {setup.kind === "latihan" && (
            <div>
              <h3 className="font-display mb-2 text-wood">Lawan</h3>
              <Segmented
                value={setup.versus ? "udin" : "solo"}
                onChange={(value) => prepare({ kind: "latihan", versus: value === "udin" })}
                options={[
                  { value: "solo", label: "Latihan Sendiri" },
                  { value: "udin", label: "Lawan Udin (Bot)" },
                ]}
              />
            </div>
          )}

          <ul className="rounded-2xl bg-[#fff0cc] p-3 text-xs font-semibold text-wood/85">
            <li>• Keluarkan kelereng dari garis. Kelereng emas bernilai lebih.</li>
            <li>• Kena dan gacoanmu berhenti di luar garis? Sentil lagi tanpa mengurangi jatah.</li>
            {setup.kind === "latihan" && <li>• Jatah: {SHOTS_PER_PLAYER[setup.versus ? "versus" : "solo"]} sentilan.</li>}
            <li>
              • {touch
                ? "Geser layar ke belakang seperti ketapel, lalu lepas. Joystick kiri untuk berjalan."
                : "Arahkan mouse, tahan klik untuk tenaga, lepas untuk menyentil. WASD untuk berjalan."}
            </li>
          </ul>
        </div>
      </Panel>
      {offer && (
        <Modal title="Baru pertama main?">
          <p className="mb-3 text-sm font-bold text-wood/80">Belajar dulu cara membidik dan menyentil. Cuma sebentar.</p>
          <div className="flex flex-col gap-2">
            <Button
              variant="green"
              onClick={() => {
                useGame.setState({ afterTutorial: setup });
                startMatch({ kind: "tutorial" });
              }}
            >
              Ajari Aku
            </Button>
            <Button
              onClick={() => {
                useProgress.getState().finishTutorial();
                setOffer(false);
                start();
              }}
            >
              Sudah Paham, Lewati
            </Button>
          </div>
        </Modal>
      )}
    </>
  );
}
