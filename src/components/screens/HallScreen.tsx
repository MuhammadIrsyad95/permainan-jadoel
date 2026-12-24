"use client";

import { Crown, Flame, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Panel } from "@/components/ui/Panel";
import { fetchHall } from "@/lib/ranked";
import type { HallEntry } from "@/shared/hall";
import { useGame } from "@/store/game";

const date = (at: number) => new Date(at).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });

export function HallScreen() {
  const go = useGame((s) => s.go);
  const [entries, setEntries] = useState<HallEntry[] | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    fetchHall()
      .then((result) => {
        if (!active) return;
        setEntries(result);
        setError("");
      })
      .catch((e: Error) => active && setError(e.message));
    return () => {
      active = false;
    };
  }, [attempt]);

  const notice = error || (!entries ? "Memuat…" : entries.length === 0 ? "Belum ada yang menaklukkan Rudi Kaluang. Jadilah yang pertama!" : "");

  return (
    <Panel
      title="Hall of Fame"
      onBack={() => go("menu")}
      footer={
        <Button className="w-full" onClick={() => setAttempt((n) => n + 1)}>
          <RefreshCw className="size-5" /> Muat Ulang
        </Button>
      }
    >
      {notice ? (
        <p className="text-center font-extrabold text-wood/70">{notice}</p>
      ) : (
        <ol className="flex flex-col gap-2" data-testid="hall">
          {entries!.map((entry, i) => (
            <li key={i} className={`flex items-center gap-3 rounded-2xl p-3 ${entry.impossible ? "bg-[#2b1636] text-[#ffe9bd]" : "bg-white text-wood"}`}>
              {entry.impossible ? <Flame className="size-7 text-[#ff7043]" /> : <Crown className="size-7 fill-[#ffc107] text-[#a86b00]" />}
              <div className="min-w-0 flex-1">
                <p className="font-display truncate text-lg">{entry.name}</p>
                <p className="text-xs font-bold opacity-80">
                  Mengalahkan {entry.lastDefeated} · {date(entry.achievedAt)}
                </p>
                <p className="text-[11px] font-extrabold">
                  Penakluk Rudi Kaluang
                  {entry.impossible && entry.impossibleAt ? ` · LEGENDA IMPOSSIBLE (${date(entry.impossibleAt)})` : ""}
                </p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
}
