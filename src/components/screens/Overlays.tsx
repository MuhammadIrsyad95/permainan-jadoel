"use client";

import { Home, Play, RotateCcw, Smartphone } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { useIsPortrait, useIsTouch } from "@/hooks/useDevice";
import { useGame } from "@/store/game";
import { beginMatch } from "@/lib/begin";
import { leaveRoom } from "@/net/session";
import { SettingsForm } from "./SettingsForm";

export function Modal({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div role="dialog" aria-label={title} className="safe-area absolute inset-0 flex items-center justify-center bg-black/45 p-3">
      <div className="animate-rise max-h-full w-full max-w-sm overflow-y-auto rounded-3xl border-4 border-[#c79550] bg-cream p-5 text-center shadow-2xl short:max-w-lg short:p-3">
        <h2 className="font-display mb-3 text-3xl text-wood short:mb-1 short:text-2xl">{title}</h2>
        {children}
      </div>
    </div>
  );
}

export function PauseMenu() {
  const setPaused = useGame((s) => s.setPaused);
  const setup = useGame((s) => s.setup);
  const go = useGame((s) => s.go);
  const [settings, setSettings] = useState(false);
  const online = useGame((s) => s.online !== null);

  return (
    <Modal title={online ? "Menu" : "Jeda"}>
      {online && <p className="mb-2 text-sm font-bold text-wood/70">Permainan online tidak bisa dijeda.</p>}
      <div className="flex flex-col gap-2.5 short:gap-1.5">
        {settings ? (
          <>
            <SettingsForm />
            <Button onClick={() => setSettings(false)}>Kembali</Button>
          </>
        ) : (
          <>
            <Button variant="primary" onClick={() => setPaused(false)}>
              <Play className="size-5 fill-current" /> Lanjutkan
            </Button>
            {!online && (
              <Button onClick={() => void beginMatch(setup)}>
                <RotateCcw className="size-5" /> Ulangi
              </Button>
            )}
            <Button onClick={() => setSettings(true)}>Pengaturan</Button>
            <Button onClick={() => (online ? leaveRoom() : go("modes"))}>
              <Home className="size-5" /> {online ? "Keluar Room" : "Keluar"}
            </Button>
          </>
        )}
      </div>
    </Modal>
  );
}

/** Remembered for the visit, so the hint does not return with every new match. */
let rotateDismissed = false;

/** Phones play best sideways. Shown once; the player may continue in portrait. */
export function RotateHint() {
  const touch = useIsTouch();
  const portrait = useIsPortrait();
  const [dismissed, setDismissed] = useState(rotateDismissed);
  if (!touch || !portrait || dismissed) return null;
  return (
    <Modal title="Putar HP-mu">
      <Smartphone className="mx-auto mb-3 size-16 rotate-90 text-[#f2761b]" />
      <p className="mb-4 text-sm font-bold text-wood/80">Kelereng paling seru dimainkan dalam posisi mendatar.</p>
      <Button
        className="mx-auto"
        onClick={() => {
          rotateDismissed = true;
          setDismissed(true);
        }}
      >
        Lanjut tegak saja
      </Button>
    </Modal>
  );
}
