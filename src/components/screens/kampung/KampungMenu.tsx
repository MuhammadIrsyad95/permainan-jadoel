"use client";

/** The village's own pause menu: errands, the bag, what to wear and the settings. */
import { useState } from "react";
import { SettingsForm } from "@/components/screens/SettingsForm";
import { Button } from "@/components/ui/Button";
import { InyiakMark } from "@/components/ui/InyiakLogo";
import { playClick } from "@/lib/audio";
import { MAIN, MISSION_IDS, MISSIONS, NPCS, offers, SECRETS, SNACKS, stepOf, WARES, type Action, type NpcId } from "@/shared/kampung/missions";
import { useGame } from "@/store/game";
import { useKampung } from "@/store/kampung";

type Tab = "menu" | "misi" | "tas" | "karakter" | "setelan";

function Missions() {
  const progress = useKampung((s) => s.progress);
  const step = stepOf(progress);
  const open = new Set((Object.keys(NPCS) as NpcId[]).flatMap((npc) => offers(progress, npc)));
  return (
    <div className="flex flex-col gap-1">
      {MISSION_IDS.map((id) => {
        const m = MISSIONS[id];
        const active = progress.active?.id === id;
        const done = progress.done.includes(id);
        return (
          <div key={id} className={`rounded-xl px-3 py-1.5 text-wood ${active ? "bg-[#ffe9a8]" : "bg-white/70"} ${!active && !done && !open.has(id) ? "opacity-50" : ""}`}>
            <p className="text-sm font-bold">
              {m.main ? `★ ${m.main}. ` : ""}
              {m.title}
              <span className="float-right text-xs">{active ? "BERJALAN" : done ? "SELESAI" : open.has(id) ? "TERSEDIA" : "TERKUNCI"}</span>
            </p>
            <p className="text-[11px] font-bold text-wood/60">
              {active && step
                ? `${step.goal} · langkah ${progress.active!.step + 1}/${m.steps.length}${step.kind === "collect" ? ` · ${progress.active!.got.length}/${step.items.length}` : ""}`
                : `Dari ${NPCS[m.giver].name} · +${m.reward} koin`}
            </p>
          </div>
        );
      })}
      <p className="pt-1 text-xs font-bold text-wood/70">
        Cerita utama {MAIN.filter((id) => progress.done.includes(id)).length}/{MAIN.length} · Tempat tersembunyi {progress.found.length}/{SECRETS.length}
      </p>
    </div>
  );
}

export function KampungMenu() {
  const [tab, setTab] = useState<Tab>("menu");
  const progress = useKampung((s) => s.progress);
  const act = (action: Action) => {
    playClick();
    const { answer, open } = useKampung.getState();
    answer(action);
    open("pause");
  };
  const close = () => useKampung.getState().open(null);

  return (
    <div data-testid="kampung-menu" className="pointer-events-auto absolute inset-0 flex items-center justify-center bg-black/45 p-3">
      <div className="flex max-h-full w-full max-w-md flex-col gap-2 rounded-3xl border-4 border-[#c79550] bg-cream p-3 shadow-2xl">
        <p className="font-display flex items-center justify-center gap-2 text-sm tracking-[0.2em] text-[#b8560e]">
          <InyiakMark className="size-7" /> INYIAK HARIMAU
        </p>
        <p className="font-display text-center text-xl text-wood">{tab === "menu" ? "Jeda" : tab === "misi" ? "Misi" : tab === "tas" ? "Tas" : tab === "karakter" ? "Karakter" : "Pengaturan"}</p>
        <div className="scroll-area min-h-0 overflow-y-auto">
          {tab === "menu" && (
            <div className="flex flex-col gap-2">
              <Button variant="green" onClick={close}>
                Lanjutkan
              </Button>
              <Button onClick={() => useKampung.getState().open("map")}>Peta</Button>
              <Button onClick={() => setTab("misi")}>Misi</Button>
              <Button onClick={() => setTab("tas")}>Tas</Button>
              <Button onClick={() => setTab("karakter")}>Karakter</Button>
              <Button onClick={() => setTab("setelan")}>Pengaturan</Button>
              <Button variant="ghost" onClick={() => useGame.getState().go("select")}>
                Keluar dari kampung
              </Button>
            </div>
          )}
          {tab === "misi" && <Missions />}
          {tab === "tas" && (
            <div className="flex flex-col gap-1.5">
              <p className="text-sm font-bold text-wood">Uang: {progress.coins} koin</p>
              {SNACKS.filter((s) => progress.bag[s.id]).map((s) => (
                <Button key={s.id} className="!py-1.5 !text-sm" onClick={() => act(`eat:${s.id}`)}>
                  {s.name} × {progress.bag[s.id]} · Makan
                </Button>
              ))}
              {!SNACKS.some((s) => progress.bag[s.id]) && <p className="text-xs font-bold text-wood/60">Belum ada makanan. Beli di Lapau Kelok.</p>}
            </div>
          )}
          {tab === "karakter" && (
            <div className="flex flex-col gap-1.5">
              {WARES.filter((w) => progress.owned.includes(w.id)).map((w) => (
                <Button key={w.id} className="!py-1.5 !text-sm" variant={progress.worn[w.slot] === w.id ? "green" : undefined} onClick={() => act(`ware:${w.id}`)}>
                  {progress.worn[w.slot] === w.id ? "Lepas" : "Pakai"} {w.name}
                </Button>
              ))}
              {!progress.owned.length && <p className="text-xs font-bold text-wood/60">Belum punya pakaian. Kunjungi Toko Pakaian di barat laut.</p>}
            </div>
          )}
          {tab === "setelan" && <SettingsForm />}
        </div>
        {tab !== "menu" && (
          <Button className="!py-1.5 !text-sm" onClick={() => setTab("menu")}>
            Kembali
          </Button>
        )}
      </div>
    </div>
  );
}
