"use client";

import { Panel } from "@/components/ui/Panel";
import { useIsTouch } from "@/hooks/useDevice";
import { useGame } from "@/store/game";
import { ControlList, KEYS, TOUCH } from "./Help";
import { SettingsForm } from "./SettingsForm";

export function SettingsScreen() {
  const go = useGame((s) => s.go);
  return (
    <Panel title="Pengaturan" onBack={() => go("menu")}>
      <SettingsForm />
    </Panel>
  );
}

export function AboutScreen() {
  const go = useGame((s) => s.go);
  const touch = useIsTouch();
  return (
    <Panel title="Tentang & Credits" onBack={() => go("menu")}>
      <div className="flex flex-col gap-3 text-sm font-semibold text-wood/85">
        <div className="rounded-2xl border-2 border-[#e0c28c] bg-white p-3 text-center" data-testid="credits">
          <p className="font-display text-lg text-wood">Dibuat oleh: Muhammad Irsyad</p>
        </div>
        <p>
          <b className="text-wood">Permainan Jadoel</b> menghidupkan kembali sore hari di kampung era 1990-an dan awal
          2000-an: tanah lapang, warung, pos ronda, dan teman-teman yang memanggil dari depan rumah.
        </p>
        <p className="text-xs">Data peta INYIAK HARIMAU (Guguak Tinggi): © OpenStreetMap contributors (ODbL).</p>
        <h3 className="font-display text-base text-wood">{touch ? "Kontrol layar sentuh" : "Kontrol komputer"}</h3>
        <ControlList rows={touch ? TOUCH : KEYS} />
      </div>
    </Panel>
  );
}
