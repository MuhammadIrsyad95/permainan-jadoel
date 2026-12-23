"use client";

import { Play } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Panel, Segmented } from "@/components/ui/Panel";
import { SHOOTERS } from "@/config/marbles";
import { SHOTS_PER_PLAYER, type MatchMode } from "@/game/marble/rules";
import { useIsTouch } from "@/hooks/useDevice";
import { useGame } from "@/store/game";
import { useSettings } from "@/store/settings";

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

export function MatchSetup() {
  const go = useGame((s) => s.go);
  const startMatch = useGame((s) => s.startMatch);
  const shooter = useSettings((s) => s.shooter);
  const bestSolo = useSettings((s) => s.bestSolo);
  const set = useSettings((s) => s.set);
  const touch = useIsTouch();
  const [mode, setMode] = useState<MatchMode>("solo");

  return (
    <Panel
      title="Kelereng"
      onBack={() => go("menu")}
      footer={
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-extrabold text-wood/70">Rekor latihan: {bestSolo} poin</span>
          <Button variant="green" className="px-8 text-lg" onClick={() => startMatch(mode)}>
            <Play className="size-5 fill-current" /> Mulai Main
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <div>
          <h3 className="font-display mb-2 text-wood">Pilih gacoanmu</h3>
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
        </div>

        <div>
          <h3 className="font-display mb-2 text-wood">Mode</h3>
          <Segmented
            value={mode}
            onChange={setMode}
            options={[
              { value: "solo", label: "Latihan Sendiri" },
              { value: "versus", label: "Lawan Udin (Bot)" },
            ]}
          />
        </div>

        <ul className="rounded-2xl bg-[#fff0cc] p-3 text-xs font-semibold text-wood/85">
          <li>• Keluarkan kelereng dari lingkaran. Kelereng emas bernilai 3 poin.</li>
          <li>• Kena dan gacoanmu berhenti di luar lingkaran? Sentil lagi tanpa mengurangi jatah.</li>
          <li>• Jatah: {SHOTS_PER_PLAYER[mode]} sentilan{mode === "versus" ? " per pemain" : ""}.</li>
          <li>
            • {touch
              ? "Geser layar ke belakang seperti ketapel, lalu lepas. Joystick kiri untuk berjalan."
              : "Arahkan mouse, tahan klik untuk tenaga, lepas untuk menyentil. WASD untuk berjalan."}
          </li>
        </ul>
      </div>
    </Panel>
  );
}
