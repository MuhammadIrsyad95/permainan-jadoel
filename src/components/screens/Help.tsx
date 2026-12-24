"use client";

import { Button } from "@/components/ui/Button";
import { useIsTouch } from "@/hooks/useDevice";
import { useGame } from "@/store/game";
import { Modal } from "./Overlays";

export const KEYS: [string, string][] = [
  ["Mouse", "Arahkan bidikan"],
  ["Tahan klik / Spasi", "Isi tenaga, lepas untuk menyentil"],
  ["Klik kanan", "Batalkan sentilan"],
  ["W A S D", "Berjalan mengelilingi lingkaran"],
  ["Q / E, ← →", "Geser bidikan"],
  ["C", "Ganti sudut kamera"],
  ["H", "Bantuan"],
  ["F", "Layar penuh"],
  ["Esc / P", "Jeda"],
];

export const TOUCH: [string, string][] = [
  ["Geser layar", "Tarik berlawanan sasaran (ketapel); lepas untuk menyentil"],
  ["Kembalikan jari", "Batalkan sentilan"],
  ["Joystick kiri", "Berjalan mengelilingi lingkaran"],
  ["Tombol mata", "Lihat dari atas"],
  ["Tombol ?", "Bantuan"],
];

export function ControlList({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-left text-sm font-semibold text-wood/85">
      {rows.map(([key, action]) => (
        <div key={key} className="contents">
          <dt className="rounded-md bg-wood/10 px-2 text-center font-extrabold text-wood">{key}</dt>
          <dd>{action}</dd>
        </div>
      ))}
    </dl>
  );
}

export function HelpModal() {
  const touch = useIsTouch();
  const setHelp = useGame((s) => s.setHelp);
  return (
    <Modal title="Petunjuk">
      <ControlList rows={touch ? TOUCH : KEYS} />
      <ul className="mt-3 rounded-2xl bg-[#fff0cc] p-3 text-left text-xs font-semibold text-wood/85">
        <li>• Kelereng yang keluar garis menjadi poinmu.</li>
        <li>• Ada yang keluar dan gacoanmu di luar garis: sentil lagi.</li>
        <li>• Garis titik = jalur gacoan, panah kuning = arah kelereng yang kena.</li>
        <li>• Tanding lawan jagoan: waktu membidik 4 menit. Habis = giliran hangus.</li>
      </ul>
      <Button variant="primary" className="mt-3 w-full" onClick={() => setHelp(false)}>
        Lanjut Main
      </Button>
    </Modal>
  );
}
