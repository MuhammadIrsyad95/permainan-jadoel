"use client";

import { Segmented } from "@/components/ui/Panel";
import { QUALITY_LABELS, type QualityChoice } from "@/config/quality";
import { useSettings } from "@/store/settings";

const ON_OFF = [
  { value: "on", label: "Nyala" },
  { value: "off", label: "Mati" },
] as const;

export function SettingsForm() {
  const { quality, autoLevel, sound, showFps, set } = useSettings();
  return (
    <div className="flex flex-col gap-4 text-left">
      <div>
        <h3 className="font-display mb-1 text-wood">Grafik</h3>
        <Segmented
          value={quality}
          onChange={(value: QualityChoice) => set({ quality: value })}
          options={(Object.keys(QUALITY_LABELS) as QualityChoice[]).map((value) => ({ value, label: QUALITY_LABELS[value] }))}
        />
        <p className="mt-1 text-xs font-semibold text-wood/65">
          {quality === "auto"
            ? `Menyesuaikan dengan perangkat. Saat ini: ${QUALITY_LABELS[autoLevel]}.`
            : "Rendah: tanpa bayangan, paling lancar. Tinggi: bayangan halus dan rumput lebat."}
        </p>
      </div>
      <div>
        <h3 className="font-display mb-1 text-wood">Suara</h3>
        <Segmented value={sound ? "on" : "off"} onChange={(value) => set({ sound: value === "on" })} options={ON_OFF} />
      </div>
      <div>
        <h3 className="font-display mb-1 text-wood">Tampilkan FPS</h3>
        <Segmented value={showFps ? "on" : "off"} onChange={(value) => set({ showFps: value === "on" })} options={ON_OFF} />
      </div>
    </div>
  );
}
