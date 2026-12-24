"use client";

import dynamic from "next/dynamic";
import { Home, Maximize, Pause, Play, RotateCcw, Smartphone, Trophy } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Modal } from "@/components/screens/Overlays";
import { Button, IconButton } from "@/components/ui/Button";
import { Panel, Segmented } from "@/components/ui/Panel";
import { OUTFITS, type CharacterLook } from "@/config/character";
import { KOLOK_COLORS, PAROK, PAROK_FRIENDS, type KolokColor } from "@/config/parok";
import { useFullscreen, useIsPortrait, useIsTouch } from "@/hooks/useDevice";
import { pullShot } from "@/shared/parok/aim";
import { parokWinners, thrower, type ParokMatch } from "@/shared/parok/match";
import type { Throw } from "@/shared/parok/physics";
import { useGame } from "@/store/game";
import { parokAim, useParok, type Seat } from "@/store/parok";
import { useSettings } from "@/store/settings";

const KolokPreview = dynamic(() => import("./KolokPreview"), { ssr: false });
const CharacterPreview = dynamic(() => import("./CharacterPreview"), { ssr: false });

/** The characters on offer: your own from the character menu, or one of the village friends. */
const ROSTER = PAROK_FRIENDS.map((f) => f.name);

/** You first, then as many friends as asked, never the one you took. */
function seatsFor(name: string, character: string, color: KolokColor, friends: number, own: CharacterLook): Seat[] {
  const mine = PAROK_FRIENDS.find((f) => f.name === character);
  const others = PAROK_FRIENDS.filter((f) => f !== mine).slice(0, friends);
  let label = name.trim() || "Pemain 1";
  if (others.some((f) => f.name.toLowerCase() === label.toLowerCase())) label = `${label} (kamu)`;
  return [
    { name: label, character: mine?.name ?? "sendiri", look: mine?.look ?? own, kolok: color },
    ...others.map((f) => ({ name: f.name, character: f.name, look: f.look, kolok: f.kolok })),
  ];
}

const stepsFor = (ante: number) => [
  ["Pilih kolok", "Semua kolok sama kuat; bedanya hanya rupa. Putar dan perbesar dulu di layar awal."],
  ["Tumpukan kartu", `Setiap pemain menaruh ${ante} kartu di dalam kotak, ${PAROK.throwDistance} meter di depanmu. Tiap cycle, semua melempar dua kali: dari garis, lalu dari tempat kolokmu berhenti.`],
  ["Bidik dan atur tenaga", "Tekan layar lalu tarik ke belakang. Makin jauh tarikan, makin kuat; arah tarikan menentukan arah lemparan."],
  ["Lepas untuk melempar", "Kolok keluar dari tangan kanan dan putarannya membawanya sedikit ke kanan. Bidik agak ke kiri dan perkirakan tenaganya."],
  ["Aturan klaim", "Kartu jadi milikmu hanya kalau SELURUHNYA di luar garis kotak dan tidak lagi menyentuh tumpukan, langsung maupun lewat kartu lain."],
];

function Tutorial({ ante }: { ante: number }) {
  const [step, setStep] = useState(0);
  const steps = stepsFor(ante);
  const last = step === steps.length - 1;
  return (
    <Modal title={`${step + 1}. ${steps[step][0]}`}>
      <p className="mb-4 text-sm font-bold text-wood/80">{steps[step][1]}</p>
      <div className="flex justify-center gap-2">
        <Button onClick={() => useParok.getState().set({ tutorialSeen: true })}>Lewati</Button>
        <Button variant="primary" onClick={() => (last ? useParok.getState().set({ tutorialSeen: true }) : setStep(step + 1))}>
          {last ? "Mulai main" : "Lanjut"}
        </Button>
      </div>
    </Modal>
  );
}

const ANTES: readonly number[] = PAROK.anteChoices;
const FIELD = "w-full rounded-xl border-2 border-[#e0c28c] bg-white px-3 py-2 text-sm font-extrabold text-wood";

function Setup() {
  const { color, friends, length, name, character, ante, set, start } = useParok();
  const own = useSettings((s) => s.look);
  const [custom, setCustom] = useState(false);
  const typing = custom || !ANTES.includes(ante);
  const short = length === "short";
  const validAnte = short || (Number.isInteger(ante) && ante >= 1 && ante <= PAROK.startingCards);
  const look = PAROK_FRIENDS.find((f) => f.name === character)?.look ?? own;
  const stake = short ? PAROK.ante : ante;

  return (
    <Panel
      title="PAROK-PAROK"
      onBack={() => useGame.getState().go("select")}
      footer={
        <>
          <p className="mb-1 text-center text-xs font-extrabold text-wood/80" data-testid="parok-pile">
            {validAnte
              ? `Tumpukan awal: ${friends + 1} pemain × ${stake} = ${(friends + 1) * stake} kartu · stokmu jadi ${PAROK.startingCards - stake}`
              : `Isi jumlah kartu antara 1 dan ${PAROK.startingCards}.`}
          </p>
          <Button variant="primary" className="w-full py-2 text-lg disabled:opacity-50" disabled={!validAnte} onClick={() => start(seatsFor(name, character, color, friends, own))}>
            <Play className="size-5 fill-current" /> Mulai Main
          </Button>
        </>
      }
    >
      <div className="grid gap-4 text-left sm:grid-cols-2 short:grid-cols-2">
        <div className="flex flex-col gap-2">
          <h3 className="font-display text-wood">Karaktermu</h3>
          <div data-testid="character-preview" className="h-36 overflow-hidden rounded-2xl border-3 border-[#c79550] bg-gradient-to-b from-[#fff3d6] to-[#d9a86a] short:h-28">
            <CharacterPreview look={look} />
          </div>
          <Segmented value={character} onChange={(value) => set({ character: value })} options={[{ value: "sendiri", label: "Punyaku" }, ...ROSTER.map((value) => ({ value, label: value }))]} />
          <label className="font-display text-wood">
            Namamu
            <input className={FIELD} value={name} maxLength={14} placeholder="Pemain 1" aria-label="Namamu" onChange={(e) => set({ name: e.target.value })} />
          </label>
        <div>
          <h3 className="font-display mb-1 text-wood">Jumlah teman (bot)</h3>
          <Segmented value={String(friends)} onChange={(v) => set({ friends: Number(v) })} options={["1", "2", "3", "4"].map((v) => ({ value: v, label: v }))} />
        </div>
        </div>
        <div className="flex flex-col gap-2">
          <h3 className="font-display text-wood">Pilih kolok</h3>
          <div data-testid="kolok-preview" className="h-36 overflow-hidden rounded-2xl border-3 border-[#c79550] bg-gradient-to-b from-[#fff3d6] to-[#d9a86a] short:h-28">
            <KolokPreview color={color} />
          </div>
          <p className="text-center text-xs font-bold text-wood/70">Geser untuk memutar · gulir atau cubit untuk zoom</p>
          <Segmented<KolokColor>
            value={color}
            onChange={(value) => set({ color: value })}
            options={(Object.keys(KOLOK_COLORS) as KolokColor[]).map((value) => ({ value, label: KOLOK_COLORS[value].label }))}
          />
        <div>
          <h3 className="font-display mb-1 text-wood">Lama permainan</h3>
          <Segmented<ParokMatch["length"]>
            value={length}
            onChange={(value) => set({ length: value })}
            options={[
              { value: "full", label: "Normal" },
              { value: "short", label: `Singkat (${PAROK.shortRounds} cycle)` },
            ]}
          />
        </div>
        <div>
          <h3 className="font-display mb-1 text-wood">Berapa kartu yang dipasang setiap pemain?</h3>
          {short ? (
            <p className="text-xs font-bold text-wood/70">Mode Singkat selalu {PAROK.ante} kartu.</p>
          ) : (
            <>
              <Segmented
                value={typing ? "custom" : String(ante)}
                onChange={(v) => {
                  setCustom(v === "custom");
                  if (v !== "custom") set({ ante: Number(v) });
                }}
                options={[...ANTES.map((v) => ({ value: String(v), label: String(v) })), { value: "custom", label: "Custom" }]}
              />
              {typing && (
                <input
                  className={`${FIELD} mt-2`}
                  inputMode="numeric"
                  maxLength={3}
                  aria-label="Jumlah kartu custom"
                  value={ante || ""}
                  onChange={(e) => {
                    setCustom(true);
                    set({ ante: Number(e.target.value.replace(/\D/g, "")) });
                  }}
                />
              )}
            </>
          )}
        </div>
        </div>
      </div>
    </Panel>
  );
}

/** Press, pull back and let go. The kolok flies opposite to the pull. */
function Controls() {
  const [pull, setPull] = useState<{ x: number; y: number; dx: number; dy: number; max: number; shot: Throw | null } | null>(null);
  const start = useRef<{ id: number; x: number; y: number; max: number } | null>(null);
  const end = () => {
    start.current = null;
    parokAim.pulling = false;
    parokAim.aim = 0;
    parokAim.power = 0;
    setPull(null);
  };
  // Pausing or the turn passing drops a half-made pull.
  useEffect(
    () => () => {
      parokAim.pulling = false;
    },
    [],
  );
  const shotAt = (x: number, y: number) => (start.current ? pullShot(x - start.current.x, y - start.current.y, start.current.max) : null);
  return (
    <>
      <div
        data-testid="parok-aim"
        className="absolute inset-0 cursor-grab touch-none select-none active:cursor-grabbing"
        onPointerDown={(e) => {
          if (start.current || e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          // Full strength must be reachable even when the press is near the bottom edge.
          const max = Math.max(60, Math.min(200, window.innerHeight * 0.3, window.innerHeight - e.clientY - 8));
          start.current = { id: e.pointerId, x: e.clientX, y: e.clientY, max };
        }}
        onPointerMove={(e) => {
          const from = start.current;
          if (!from || from.id !== e.pointerId) return;
          const shot = shotAt(e.clientX, e.clientY);
          parokAim.pulling = Boolean(shot);
          parokAim.aim = shot?.aim ?? 0;
          parokAim.power = shot?.power ?? 0;
          setPull({ x: from.x, y: from.y, dx: e.clientX - from.x, dy: e.clientY - from.y, max: from.max, shot });
        }}
        onPointerUp={(e) => {
          if (start.current?.id !== e.pointerId) return;
          const shot = shotAt(e.clientX, e.clientY);
          end();
          if (shot) useParok.getState().throwNow(shot);
        }}
        onPointerCancel={end}
      />
      {pull && (
        <svg className="pointer-events-none fixed inset-0 h-full w-full" aria-hidden>
          <circle cx={pull.x} cy={pull.y} r={14} fill="none" stroke="white" strokeWidth={3} opacity={0.8} />
          <line x1={pull.x} y1={pull.y} x2={pull.x + pull.dx} y2={pull.y + pull.dy} stroke="white" strokeWidth={4} strokeLinecap="round" strokeDasharray="2 9" />
          <circle cx={pull.x + pull.dx} cy={pull.y + pull.dy} r={18} fill="#f58a21" stroke="white" strokeWidth={3} />
        </svg>
      )}
      <p
        data-testid="parok-pull"
        className="pointer-events-none absolute right-3 bottom-3 max-w-[60vw] rounded-full bg-black/45 px-3 py-1 text-xs font-bold text-white"
      >
        {pull?.shot ? `Tenaga ${Math.round(pull.shot.power * 100)}% · lepas untuk melempar` : pull ? "Tarik ke bawah untuk melempar" : "Tekan, tarik ke belakang, lalu lepas"}
      </p>
    </>
  );
}

/** A tiny portrait: skin with a ring the colour of the shirt. */
function Face({ look }: { look: CharacterLook }) {
  return <span aria-hidden className="inline-block size-4 shrink-0 rounded-full border-[3px]" style={{ background: look.skin, borderColor: OUTFITS[look.outfit].shirt }} />;
}

function Playing({ match }: { match: ParokMatch }) {
  const phase = useParok((s) => s.phase);
  const paused = useParok((s) => s.paused);
  const tutorialSeen = useParok((s) => s.tutorialSeen);
  const seats = useParok((s) => s.seats);
  const fullscreen = useFullscreen();
  const current = thrower(match);
  const player = match.players[current];
  const claim = match.lastClaim;
  const later = match.order.slice(match.turn + 1).map((i) => match.players[i].name);
  const myTurn = !match.over && !player.bot && phase === "aim";

  return (
    <>
      {myTurn && !paused && tutorialSeen && <Controls />}
      <div className="safe-area pointer-events-none absolute inset-0 flex flex-col p-2 sm:p-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {match.players.map((p, i) => (
              <div
                key={i}
                data-testid={`parok-player-${i}`}
                className={`rounded-2xl px-3 py-1 text-center shadow ${i === current && !match.over ? "bg-[#f58a21] text-white ring-2 ring-white" : "bg-cream/90 text-wood"} ${p.out ? "opacity-60" : ""}`}
              >
                <p className="flex items-center justify-center gap-1 text-[10px] font-extrabold uppercase">
                  {seats[i] && <Face look={seats[i].look} />}
                  {p.name}
                </p>
                {p.out ? <p className="text-[9px] leading-tight font-extrabold">KEHABISAN KARTU</p> : <p className="font-display text-xl leading-none">{p.cards}</p>}
                <p className="text-[9px] font-bold whitespace-nowrap opacity-80" data-testid={`parok-taken-${i}`}>
                  cycle +{p.cycleWon} · total {p.won}
                </p>
              </div>
            ))}
          </div>
          <div className="pointer-events-auto flex gap-2">
            {fullscreen.supported && (
              <IconButton label="Layar penuh" onClick={fullscreen.toggle}>
                <Maximize className="size-5" />
              </IconButton>
            )}
            <IconButton label="Jeda" onClick={() => useParok.getState().set({ paused: true })}>
              <Pause className="size-5" />
            </IconButton>
          </div>
        </div>
        <div className="mt-1.5 w-fit max-w-[60vw] rounded-xl bg-black/45 px-3 py-1 text-xs font-bold text-white">
          <p>
            Cycle {match.round} · Lemparan {match.leg + 1}/2 · Sisi {match.leg + 1} · Arena {match.ground.length} kartu · Pasang {match.ante}
          </p>
          <p className="opacity-80" data-testid="parok-order">
            {later.length ? `Berikutnya: ${later.join(" → ")}` : match.leg === 0 ? "Berikutnya: lemparan kedua, dari kolok terjauh" : "Berikutnya: cycle baru, dari perolehan terbanyak"}
          </p>
          <p className="opacity-80" data-testid="parok-cycle">
            {match.lastCycle && `Cycle ${match.round - 1}: ${match.players.map((p, i) => `${p.name} +${match.lastCycle![i]}`).join(", ")}`}
          </p>
        </div>
        {!match.over && (
          <div className="mt-1 flex flex-col items-center gap-1 sm:absolute sm:inset-x-0 sm:top-2 sm:mt-0 short:right-2 short:left-auto short:top-16 short:items-end">
            <p data-testid="parok-turn" key={`${match.round}-${match.leg}-${match.turn}-${current}`} className="toast font-display flex items-center gap-2 text-base">
              {seats[current] && <Face look={seats[current].look} />}
              {player.bot ? `GILIRAN ${player.name.toUpperCase()}` : `GILIRAN KAMU, ${player.name}`}
            </p>
            {claim && phase === "aim" && (
              <p data-testid="parok-claim" className="rounded-full bg-black/55 px-3 py-0.5 text-xs font-extrabold text-white">
                {claim.count > 0 ? `${match.players[claim.player].name} dapat ${claim.count} kartu!` : `${match.players[claim.player].name} belum dapat kartu`}
                {claim.newRound ? " Cycle baru!" : ""}
              </p>
            )}
          </div>
        )}
      </div>
    </>
  );
}

function Result({ match }: { match: ParokMatch }) {
  const seats = useParok((s) => s.seats);
  const winners = parokWinners(match);
  const lost = match.players[0].out;
  const title = lost ? "Kamu Kehabisan Kartu" : winners.length > 1 ? "Seri!" : winners[0] === 0 ? "Kamu Menang!" : `${match.players[winners[0]].name} Menang!`;
  return (
    <Modal title={title}>
      {lost && <p className="mb-2 text-sm font-extrabold text-wood">Pemenang: {winners.map((i) => match.players[i].name).join(", ")}</p>}
      <ul className="mb-3 flex flex-col gap-1">
        {match.players
          .map((p, i) => ({ p, i }))
          .sort((a, b) => b.p.cards - a.p.cards)
          .map(({ p, i }) => (
            <li key={i} className={`flex items-center justify-between gap-2 rounded-xl px-3 py-1 text-left text-sm font-extrabold text-wood ${winners.includes(i) ? "bg-[#ffe29a]" : "bg-white/70"}`}>
              <span className="flex items-center gap-1.5">
                {winners.includes(i) ? <Trophy className="size-4" /> : seats[i] && <Face look={seats[i].look} />}
                <span>
                  {p.name}
                  <span className="block text-[10px] text-wood/60">
                    {seats[i]?.character === "sendiri" ? "Karakter sendiri" : seats[i]?.character} · {winners.includes(i) ? "Menang" : p.out ? "Kehabisan kartu" : "Kalah"}
                  </span>
                </span>
              </span>
              <span className="text-right">
                {p.cards} kartu
                <span className="block text-[10px] text-wood/60">direbut {p.won}</span>
              </span>
            </li>
          ))}
      </ul>
      {match.ground.length > 0 && <p className="mb-2 text-xs font-bold text-wood/70">{match.ground.length} kartu masih di arena.</p>}
      <div className="flex flex-col gap-2 short:flex-row">
        <Button variant="green" className="short:flex-1" onClick={() => useParok.getState().start(seats)}>
          <RotateCcw className="size-5" /> Main Lagi
        </Button>
        <Button className="short:flex-1" onClick={() => useParok.getState().leave()}>
          <Home className="size-5" /> Kembali
        </Button>
      </div>
    </Modal>
  );
}

export function ParokScreen() {
  const match = useParok((s) => s.match);
  const paused = useParok((s) => s.paused);
  const tutorialSeen = useParok((s) => s.tutorialSeen);
  const watching = useParok((s) => s.watching);
  const touch = useIsTouch();
  const portrait = useIsPortrait();
  const [keepPortrait, setKeepPortrait] = useState(false);

  useEffect(() => {
    void useParok.persist.rehydrate();
    // Development helper for automated play-testing.
    if (process.env.NODE_ENV !== "production") Object.assign(window, { __parok: useParok, __parokAim: parokAim });
    const onHide = () => {
      const s = useParok.getState();
      if (document.hidden && s.match && !s.match.over) s.set({ paused: true });
    };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      useParok.getState().leave();
    };
  }, []);

  return (
    <>
      {!match ? <Setup /> : <Playing match={match} />}
      {match && !match.over && !tutorialSeen && <Tutorial ante={match.ante} />}
      {match?.over && <Result match={match} />}
      {match && !match.over && match.players[0].out && !watching && (
        <Modal title="Kamu Kehabisan Kartu">
          <p className="mb-3 text-sm font-bold text-wood/80">Stokmu habis, jadi kamu gugur. Teman-temanmu masih bermain.</p>
          <div className="flex flex-col gap-2">
            <Button variant="primary" onClick={() => useParok.getState().watch()}>
              Tonton sampai selesai
            </Button>
            <Button onClick={() => useParok.getState().stop()}>
              <Trophy className="size-5" /> Akhiri &amp; lihat hasil
            </Button>
          </div>
        </Modal>
      )}
      {match && !match.over && paused && (
        <Modal title="Jeda">
          <div className="flex flex-col gap-2">
            <Button variant="primary" onClick={() => useParok.getState().set({ paused: false })}>
              <Play className="size-5 fill-current" /> Lanjutkan
            </Button>
            <Button onClick={() => useParok.getState().stop()}>
              <Trophy className="size-5" /> Akhiri &amp; lihat hasil
            </Button>
            <Button onClick={() => useParok.getState().leave()}>
              <Home className="size-5" /> Kembali ke menu Parok
            </Button>
          </div>
        </Modal>
      )}
      {match && touch && portrait && !keepPortrait && (
        <Modal title="Putar HP-mu">
          <Smartphone className="mx-auto mb-3 size-16 rotate-90 text-[#f2761b]" />
          <p className="mb-4 text-sm font-bold text-wood/80">Parok-Parok paling seru dimainkan mendatar.</p>
          <Button className="mx-auto" onClick={() => setKeepPortrait(true)}>
            Lanjut tegak saja
          </Button>
        </Modal>
      )}
    </>
  );
}
