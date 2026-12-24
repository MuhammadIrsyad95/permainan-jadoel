"use client";

import { Check } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Panel, Segmented } from "@/components/ui/Panel";
import { HAIRS, HATS, OUTFITS, PLAYER_HATS, PLAYER_OUTFITS, SKINS, type CharacterLook, type HairId, type HatId, type OutfitId } from "@/config/character";
import { useGame } from "@/store/game";
import { useSettings } from "@/store/settings";

const toOptions = <T extends string>(record: Record<T, string>) =>
  (Object.keys(record) as T[]).map((value) => ({ value, label: record[value] }));

export function CharacterScreen() {
  const go = useGame((s) => s.go);
  const look = useSettings((s) => s.look);
  const set = useSettings((s) => s.set);
  const update = (patch: Partial<CharacterLook>) => set({ look: { ...look, ...patch } });

  return (
    <Panel title="Karakter" side onBack={() => go("menu")}>
      <div className="flex flex-col gap-3">
        <div>
          <h3 className="font-display mb-1 text-wood">Baju</h3>
          <Segmented
            value={look.outfit}
            onChange={(outfit: OutfitId) => update({ outfit })}
            options={PLAYER_OUTFITS.map((value) => ({ value, label: OUTFITS[value].label }))}
          />
        </div>
        <div>
          <h3 className="font-display mb-1 text-wood">Rambut</h3>
          <Segmented value={look.hair} onChange={(hair: HairId) => update({ hair })} options={toOptions(HAIRS)} />
        </div>
        <div>
          <h3 className="font-display mb-1 text-wood">Topi</h3>
          <Segmented value={look.hat} onChange={(hat: HatId) => update({ hat })} options={PLAYER_HATS.map((value) => ({ value, label: HATS[value] }))} />
        </div>
        <div>
          <h3 className="font-display mb-1 text-wood">Warna kulit</h3>
          <div className="flex gap-3">
            {SKINS.map((skin, i) => (
              <button
                key={skin}
                type="button"
                aria-label={`Warna kulit ${i + 1}`}
                aria-pressed={look.skin === skin}
                onClick={() => update({ skin })}
                className={`grid size-10 place-items-center rounded-full border-4 ${look.skin === skin ? "border-[#f58a21]" : "border-white"}`}
                style={{ background: skin }}
              >
                {look.skin === skin && <Check className="size-4 text-white" />}
              </button>
            ))}
          </div>
        </div>
        <Button variant="green" onClick={() => go("menu")}>
          Simpan
        </Button>
      </div>
    </Panel>
  );
}
