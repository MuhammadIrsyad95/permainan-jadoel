"use client";

/** Back to where you stood in the village, after a game started there. */
import { Undo2 } from "lucide-react";
import { useEffect } from "react";
import { Button } from "@/components/ui/Button";
import { useGame } from "@/store/game";
import { useKampung } from "@/store/kampung";

export function KampungReturn() {
  const screen = useGame((s) => s.screen);
  const over = useGame((s) => s.phase === "over" || s.paused);
  const visiting = useKampung((s) => s.visiting);

  useEffect(() => {
    if (!visiting) return;
    // Leaving the game by its own way out also leads home to the village.
    if (screen === "select" || screen === "menu") useGame.getState().go("kampung");
    else if (screen === "kampung") useKampung.setState({ visiting: false });
  }, [screen, visiting]);

  const offer = screen === "modes" || screen === "setup" || screen === "parok" || (screen === "game" && over);
  if (!visiting || !offer) return null;
  return (
    <div className="absolute top-1.5 left-1/2 z-50 -translate-x-1/2">
      <Button className="!py-1.5 !text-sm" variant="green" data-testid="kampung-return" onClick={() => useGame.getState().go("kampung")}>
        <Undo2 className="size-4" /> Kembali ke kampung
      </Button>
    </div>
  );
}
