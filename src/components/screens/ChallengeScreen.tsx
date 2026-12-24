"use client";

import { Check, Crown, Flame, Lock, Trophy } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Panel } from "@/components/ui/Panel";
import { FINAL_BOSS, OPPONENTS, type Opponent } from "@/config/opponents";
import { playClick, unlockAudio } from "@/lib/audio";
import { useGame } from "@/store/game";
import { opponentUnlocked, useProgress } from "@/store/progress";

/** A small face in the champion's colours. */
export function Portrait({ opponent, size = "size-12" }: { opponent: Opponent; size?: string }) {
  const { skin, hat } = opponent.look;
  return (
    <span aria-hidden className={`relative inline-block shrink-0 overflow-hidden rounded-full border-2 border-[#c79550] bg-[#cfe9f5] ${size}`}>
      <span className="absolute inset-x-[20%] top-[18%] bottom-[18%] rounded-full" style={{ background: skin }} />
      <span
        className="absolute inset-x-[18%] top-[12%] h-[24%] rounded-t-full"
        style={{ background: hat === "destar" ? "#e0a526" : hat === "topi" ? "#c62828" : "#1d1410" }}
      />
      <span className="absolute top-[46%] left-[36%] size-[8%] rounded-full bg-[#201512]" />
      <span className="absolute top-[46%] right-[36%] size-[8%] rounded-full bg-[#201512]" />
      <span className="absolute top-[64%] left-[40%] h-[5%] w-[20%] rounded-full bg-[#7a2f24]" />
      <span
        className="absolute inset-x-[14%] bottom-0 h-[20%] rounded-t-full"
        style={{ background: opponent.look.outfit === "rudi" ? "#1f1b24" : "#f2761b" }}
      />
    </span>
  );
}

export function ChallengeScreen() {
  const go = useGame((s) => s.go);
  const prepare = useGame((s) => s.prepare);
  const beaten = useProgress((s) => s.beaten);
  const impossible = useProgress((s) => s.impossible);
  const champion = beaten >= OPPONENTS.length;

  return (
    <Panel title="Tantangan Para Jagoan" onBack={() => go("modes")}>
      <div className="mb-3 flex items-center gap-3">
        <div className="h-3 flex-1 overflow-hidden rounded-full bg-wood/15">
          <div className="h-full bg-gradient-to-r from-[#ffb53d] to-[#c62828]" style={{ width: `${(beaten / OPPONENTS.length) * 100}%` }} />
        </div>
        <span className="text-sm font-extrabold text-wood">
          {beaten}/{OPPONENTS.length}
        </span>
      </div>
      <ol className="grid gap-2 sm:grid-cols-2">
        {OPPONENTS.map((opponent, index) => {
          const open = opponentUnlocked(beaten, index);
          const won = index < beaten;
          const boss = opponent.id === FINAL_BOSS.id;
          return (
            <li key={opponent.id}>
              <button
                type="button"
                disabled={!open}
                data-testid={`opponent-${opponent.id}`}
                onClick={() => {
                  unlockAudio();
                  playClick();
                  prepare({ kind: "tantangan", opponent: opponent.id, impossible: false });
                }}
                className={`flex h-full w-full items-center gap-3 rounded-2xl border-3 p-2 text-left transition enabled:hover:-translate-y-0.5 disabled:cursor-default ${
                  boss ? "border-[#b3261e] bg-[#fff0d6]" : open && !won ? "border-[#f58a21] bg-white" : "border-transparent bg-white/70"
                }`}
              >
                <span className={open ? "" : "opacity-40 grayscale"}>
                  <Portrait opponent={opponent} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="font-display flex items-center gap-1 text-wood">
                    {index + 1}. {opponent.name}
                    {boss && <Crown className="size-4 fill-[#ffc107] text-[#a86b00]" />}
                  </span>
                  <span className="block text-[11px] font-extrabold text-[#c4572f]">{boss ? `FINAL BOSS · ${opponent.title}` : opponent.title}</span>
                  <span className="block text-[11px] leading-tight font-semibold text-wood/65">
                    {open ? opponent.style : "Kalahkan lawan sebelumnya."}
                  </span>
                </span>
                {won ? <Check className="size-6 text-[#2e9b4e]" /> : !open && <Lock className="size-5 text-wood/40" />}
              </button>
            </li>
          );
        })}
      </ol>

      <div className={`mt-3 rounded-2xl border-3 p-3 ${champion ? "border-[#4a148c] bg-[#2b1636] text-[#ffe9bd]" : "border-wood/20 bg-wood/10 text-wood/60"}`}>
        <h3 className="font-display flex items-center gap-2 text-lg">
          <Flame className="size-5" /> Impossible: {FINAL_BOSS.name}
          {impossible && <Trophy className="size-5 fill-[#ffc107] text-[#ffc107]" />}
        </h3>
        <p className="mb-2 text-xs font-semibold">
          {champion
            ? "Konsentrasi penuh: hampir tidak pernah meleset, jago pantulan, dan menghukum setiap kesalahanmu. Aturan dan fisikanya tetap sama."
            : "Terbuka setelah kamu mengalahkan Rudi Kaluang."}
          {impossible && " Kamu sudah menaklukkannya: LEGENDA KELERENG!"}
        </p>
        {champion && (
          <Button variant="primary" className="w-full" onClick={() => prepare({ kind: "tantangan", opponent: FINAL_BOSS.id, impossible: true })}>
            Terima Tantangan Impossible
          </Button>
        )}
      </div>
    </Panel>
  );
}
