"use client";

/** The village on a touch screen: action buttons gathered under the right thumb; the stick has the left. */
import { ArrowUp, Bike, ChevronsUp, Flame, Megaphone, Shield, Swords, Undo2, Wind, Zap } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { playClick, unlockAudio } from "@/lib/audio";
import { kampungView as view } from "@/store/kampung";

/** Held this long, an attack button does its second thing. */
const HOLD_MS = 320;

const ROUND = "pointer-events-auto absolute grid touch-none select-none place-items-center rounded-full border backdrop-blur-sm transition active:scale-90";
const PLAIN = "border-white/35 bg-black/35 text-white shadow-[0_4px_14px_rgb(0_0_0/0.35)]";
const LIT = "border-[#ffd54f] bg-[#f58a21]/75 text-white shadow-[0_0_18px_rgb(255_150_30/0.7)]";

/** A round button: `tap` on a short press; with `hold`, a long press does that instead. */
function Action({ label, caption, at, size, look = PLAIN, tap, hold, down, up, testid, children }: {
  label: string;
  caption?: string;
  at: CSSProperties;
  size: number;
  look?: string;
  tap?: () => void;
  hold?: () => void;
  down?: () => void;
  up?: () => void;
  testid?: string;
  children: ReactNode;
}) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const held = useRef(false);
  const stop = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(() => stop, []);
  return (
    <button
      type="button"
      aria-label={label}
      data-testid={testid}
      className={`${ROUND} ${look}`}
      style={{ ...at, width: size, height: size }}
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        unlockAudio();
        held.current = false;
        down?.();
        if (hold) {
          stop();
          timer.current = setTimeout(() => {
            held.current = true;
            hold();
          }, HOLD_MS);
        }
      }}
      onPointerUp={() => {
        stop();
        up?.();
        if (!held.current && tap) {
          playClick();
          tap();
        }
      }}
      onPointerCancel={() => {
        stop();
        up?.();
      }}
      // From a keyboard or a screen reader there are no pointer events, only this.
      onClick={(e) => e.detail === 0 && tap?.()}
    >
      <span className="grid place-items-center gap-0.5">
        {children}
        {caption && <span className="text-[9px] leading-none font-extrabold tracking-wide uppercase">{caption}</span>}
      </span>
    </button>
  );
}

/** A paw's three strokes, for the claws. */
function Claws() {
  return (
    <svg viewBox="0 0 24 24" className="size-8" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" aria-hidden>
      <path d="M6 4c2 5 2 10-1 16M12 3c2 6 2 11-1 18M18 4c2 5 2 10-1 16" />
    </svg>
  );
}

export function TouchControls({ riding, airborne, gliding, tiger, energy }: { riding: boolean; airborne: boolean; gliding: boolean; tiger: boolean; energy: number }) {
  const [running, setRunning] = useState(false);
  // Nothing stays held once the buttons are gone.
  useEffect(
    () => () => {
      view.jumpHeld = false;
      view.guard = false;
    },
    [],
  );
  const moving = airborne ? gliding : running;

  return (
    // A fixed cluster, shrunk a little on very narrow phones, so that no two buttons ever meet.
    <div className="pointer-events-none relative h-[220px] w-[220px] shrink-0 origin-bottom-right [@media(max-width:359px)]:scale-[0.84] [@media(max-height:379px)]:scale-90">
      {riding ? (
        <Action label="Klakson" caption="Klakson" at={{ right: 0, bottom: 0 }} size={80} tap={() => (view.horn = true)}>
          <Megaphone className="size-7" />
        </Action>
      ) : (
        <>
          <Action label="Cakar (tahan untuk ground smash)" caption="Cakar" testid="kampung-claw" at={{ right: 0, bottom: 0 }} size={84} look="border-[#ffb53d] bg-[#c2560c]/70 text-white shadow-[0_0_20px_rgb(255_140_20/0.5)]" tap={() => (view.attack = "cakar")} hold={() => (view.smash = true)}>
            <Claws />
          </Action>
          <Action
            label="Lompat (tahan untuk super jump)"
            caption="Lompat"
            at={{ right: 2, bottom: 96 }}
            size={64}
            down={() => (view.jumpHeld = view.jump = true)}
            up={() => (view.jumpHeld = false)}
          >
            <ChevronsUp className="size-6" />
          </Action>
          {/* One button for speed: it sprints on the ground and glides in the air. */}
          <Action
            label={airborne ? "Meluncur" : "Lari cepat"}
            caption={airborne ? "Glide" : "Lari"}
            at={{ right: 96, bottom: 2 }}
            size={64}
            look={moving ? LIT : PLAIN}
            tap={() => {
              if (airborne) view.glide = !view.glide;
              else {
                view.run = !running;
                setRunning(!running);
              }
            }}
          >
            {airborne ? <Wind className="size-6" /> : <ArrowUp className="size-6" />}
          </Action>
          <Action label="Tangkis" caption="Tangkis" testid="kampung-guard" at={{ right: 74, bottom: 148 }} size={52} down={() => (view.guard = true)} up={() => (view.guard = false)}>
            <Shield className="size-5" />
          </Action>
          <Action label="Elak" caption="Elak" testid="kampung-dodge" at={{ right: 146, bottom: 74 }} size={52} down={() => (view.dodge = true)}>
            <Undo2 className="size-5" />
          </Action>
          <Action label="Air dash" caption="Dash" testid="kampung-dash" at={{ right: 82, bottom: 82 }} size={56} look={airborne ? PLAIN : `${PLAIN} opacity-45`} down={() => (view.dash = true)}>
            <Zap className="size-5" />
          </Action>
          <Action label="Tenaga harimau (tahan saat penuh: jurus Raja Harimau)" testid="kampung-surge" at={{ right: 8, bottom: 168 }} size={52} look={tiger ? LIT : PLAIN} tap={() => (view.surge = true)} hold={() => (view.ultimate = true)}>
            {/* The ring shows how much strength is left. */}
            <span className="absolute inset-0 rounded-full" style={{ background: `conic-gradient(#ffb53d ${energy * 360}deg, transparent 0)`, mask: "radial-gradient(farthest-side, transparent calc(100% - 3px), #000 0)" }} />
            <Flame className="size-6" />
          </Action>
          <Action label="Pukul (tahan untuk tendang)" caption="Pukul" testid="kampung-punch" at={{ right: 168, bottom: 8 }} size={52} tap={() => (view.attack = "pukul")} hold={() => (view.attack = "tendang")}>
            <Swords className="size-5" />
          </Action>
        </>
      )}
    </div>
  );
}

/** Small pills for what is at hand: a bicycle, a husk. */
export function TouchPill({ label, onTap, testid }: { label: string; onTap: () => void; testid?: string }) {
  return (
    <button
      type="button"
      data-testid={testid}
      onClick={() => {
        unlockAudio();
        playClick();
        onTap();
      }}
      className="pointer-events-auto flex items-center gap-1.5 rounded-full border border-white/35 bg-black/45 px-3 py-2 text-xs font-extrabold text-white backdrop-blur-sm active:scale-95"
    >
      {testid === "kampung-bike" && <Bike className="size-4" />}
      {label}
    </button>
  );
}
