"use client";

import { Panel } from "@/components/ui/Panel";
import { useGame } from "@/store/game";
import { SettingsForm } from "./SettingsForm";

export function SettingsScreen() {
  const go = useGame((s) => s.go);
  return (
    <Panel title="Pengaturan" onBack={() => go("menu")}>
      <SettingsForm />
    </Panel>
  );
}

const KEYS: [string, string][] = [
  ["Mouse", "Arahkan bidikan"],
  ["Tahan klik / Spasi", "Isi tenaga, lepas untuk menyentil"],
  ["Klik kanan", "Batalkan sentilan"],
  ["W A S D", "Berjalan mengelilingi lingkaran"],
  ["Q / E, ← →", "Geser bidikan"],
  ["C", "Ganti sudut kamera"],
  ["F", "Layar penuh"],
  ["Esc / P", "Jeda"],
];

export function AboutScreen() {
  const go = useGame((s) => s.go);
  return (
    <Panel title="Tentang" onBack={() => go("menu")}>
      <div className="flex flex-col gap-3 text-sm font-semibold text-wood/85">
        <p>
          <b className="text-wood">Permainan Jadoel</b> menghidupkan kembali sore hari di kampung era 1990-an dan awal
          2000-an: tanah lapang, warung, pos ronda, dan teman-teman yang memanggil dari depan rumah.
        </p>
        <p>Permainan pertama adalah Kelereng. Petak Umpet, Congklak, Engklek, Lompat Tali, dan Layangan menyusul.</p>
        <h3 className="font-display text-base text-wood">Kontrol komputer</h3>
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
          {KEYS.map(([key, action]) => (
            <div key={key} className="contents">
              <dt className="rounded-md bg-wood/10 px-2 text-center font-extrabold text-wood">{key}</dt>
              <dd>{action}</dd>
            </div>
          ))}
        </dl>
        <h3 className="font-display text-base text-wood">Kontrol layar sentuh</h3>
        <p>
          Geser di mana saja pada layar ke arah berlawanan dari sasaran (seperti ketapel), lalu lepas. Kembalikan jari ke
          titik awal untuk membatalkan. Gunakan joystick untuk berjalan.
        </p>
      </div>
    </Panel>
  );
}
