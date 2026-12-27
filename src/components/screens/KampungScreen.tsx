"use client";

import { ArrowUp, Armchair, Bike, Coins, Map as MapIcon, MessageCircle, Pause } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button, IconButton } from "@/components/ui/Button";
import { useIsTouch } from "@/hooks/useDevice";
import { playClick, playScore, unlockAudio } from "@/lib/audio";
import { NPCS, objective, wanted, type Action, type NpcId } from "@/shared/kampung/missions";
import { BENCH, FIELD } from "@/shared/kampung/places";
import { guide } from "@/shared/kampung/route";
import { placeName } from "@/shared/kampung/world";
import { MOTORED } from "@/shared/kampung/vehicles";
import { FEATURES } from "@/config/features";
import { useGame } from "@/store/game";
import { kampungView as view, useKampung } from "@/store/kampung";
import { Joystick } from "./Joystick";
import { TouchControls, TouchPill } from "./kampung/TouchControls";
import { BigMap } from "./kampung/BigMap";
import { KampungMenu } from "./kampung/KampungMenu";
import { line, MapArt } from "./kampung/MapArt";

/** Metres across the little map. */
const SPAN = 200;
const RIDES: typeof MOTORED = FEATURES.modern ? MOTORED : [];

const snapshot = () => ({ x: view.x, z: view.z, yaw: view.yaw, dog: view.dog, bike: view.bike, riding: view.riding, sitting: view.sitting, vehicle: view.vehicle, stamina: view.stamina, parked: view.parked, holding: view.holding, canPick: view.canPickShown, charge: view.charge, lift: view.lift, gliding: view.gliding, tiger: view.tiger, energy: view.energy, hp: view.hp, foe: view.foe, prey: view.prey });
type Me = ReturnType<typeof snapshot>;

/** A north-up map of the streets around the player; tap it for the whole village. */
function MiniMap({ me }: { me: Me }) {
  const progress = useKampung((s) => s.progress);
  const path = useKampung((s) => s.path);
  const waypoint = useKampung((s) => s.waypoint);
  const goal = waypoint ?? objective(progress).at;
  // A goal off the map is pinned to its edge.
  const pin = goal && {
    x: Math.max(me.x - SPAN / 2 + 8, Math.min(me.x + SPAN / 2 - 8, goal[0])),
    z: Math.max(me.z - SPAN / 2 + 8, Math.min(me.z + SPAN / 2 - 8, goal[1])),
  };
  return (
    <button type="button" aria-label="Buka peta" className="pointer-events-auto relative block" onClick={() => useKampung.getState().open("map")}>
      <svg data-testid="kampung-map" viewBox={`${me.x - SPAN / 2} ${me.z - SPAN / 2} ${SPAN} ${SPAN}`} className="size-32 rounded-2xl border-3 border-[#c79550] bg-[#e4dfc6] short:size-24">
        <MapArt />
        {path && <path d={line(path)} fill="none" stroke="#1e88e5" strokeWidth={5} strokeLinejoin="round" />}
        {(Object.keys(NPCS) as NpcId[]).map((id) => (
          <circle key={id} cx={NPCS[id].at[0]} cy={NPCS[id].at[1]} r={wanted(progress, id) ? 6 : 3} fill={wanted(progress, id) ? "#ffb300" : "#1e88e5"} />
        ))}
        {!me.riding && <rect x={me.bike[0] - 5} y={me.bike[1] - 5} width={10} height={10} rx={3} fill="#00897b" stroke="white" strokeWidth={1.5} />}
        {RIDES.map((k) =>
          me.riding && me.vehicle === k ? null : <rect key={k} x={me.parked[k][0] - 4} y={me.parked[k][1] - 4} width={8} height={8} rx={2} fill={k === "motor" ? "#c62828" : k === "matic" ? "#2f4f9e" : "#2f6f8f"} stroke="white" strokeWidth={1.5} />,
        )}
        {progress.active?.chasing && <circle cx={me.dog[0]} cy={me.dog[1]} r={5} fill="#6d4124" />}
        {pin && <circle cx={pin.x} cy={pin.z} r={7} fill={waypoint ? "#29b6f6" : "#e53935"} stroke="white" strokeWidth={2} />}
        <path d="M0 -10 L6 7 L0 3 L-6 7 Z" fill="#111" transform={`translate(${me.x} ${me.z}) rotate(${180 - (me.yaw * 180) / Math.PI})`} />
      </svg>
      <MapIcon className="absolute right-1 bottom-1 size-4 text-wood" />
    </button>
  );
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const look = (zoom: number) => (view.zoom = clamp(zoom, 0.55, 1.7));

/** Dragging anywhere else turns and tilts the camera; wheel or pinch moves it in and out. */
function Look() {
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const end = (e: React.PointerEvent) => pointers.current.delete(e.pointerId);
  return (
    <div
      data-testid="kampung-look"
      className="absolute inset-0 cursor-grab touch-none select-none active:cursor-grabbing"
      onWheel={(e) => look(view.zoom * (e.deltaY > 0 ? 1.1 : 0.9))}
      onPointerDown={(e) => {
        unlockAudio();
        e.currentTarget.setPointerCapture(e.pointerId);
        pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }}
      onPointerMove={(e) => {
        const last = pointers.current.get(e.pointerId);
        if (!last) return;
        const next = { x: e.clientX, y: e.clientY };
        const other = [...pointers.current].find(([id]) => id !== e.pointerId)?.[1];
        if (other) look((view.zoom * Math.hypot(last.x - other.x, last.y - other.y)) / Math.max(1, Math.hypot(next.x - other.x, next.y - other.y)));
        else {
          view.yaw -= ((next.x - last.x) / window.innerWidth) * Math.PI * 1.6;
          view.pitch = clamp(view.pitch + ((next.y - last.y) / window.innerHeight) * 1.8, 0.04, 1.05);
          view.dragged = true;
        }
        pointers.current.set(e.pointerId, next);
      }}
      onPointerUp={end}
      onPointerCancel={end}
    />
  );
}

export function KampungScreen() {
  const touch = useIsTouch();
  const progress = useKampung((s) => s.progress);
  const near = useKampung((s) => s.near);
  const dialog = useKampung((s) => s.dialog);
  const note = useKampung((s) => s.note);
  const panel = useKampung((s) => s.panel);
  const waypoint = useKampung((s) => s.waypoint);
  const path = useKampung((s) => s.path);
  const [me, setMe] = useState(snapshot);
  const goal = objective(progress);
  const trouble = useKampung((s) => s.trouble.level);

  useEffect(() => {
    // Development helper for automated play-testing.
    if (process.env.NODE_ENV !== "production") {
      Object.assign(window, { __kampung: useKampung, __kampungView: view, __npcs: NPCS, __bench: BENCH, __field: FIELD, __objective: () => objective(useKampung.getState().progress) });
    }
    // Often enough for the map, without re-rendering every frame.
    const timer = setInterval(() => setMe(snapshot()), 150);
    return () => clearInterval(timer);
  }, []);

  // A chosen destination leads the arrow along the roads; otherwise it points at the errand.
  const lead = path && waypoint ? guide(path, [me.x, me.z]) : null;
  const target = lead ? lead.next : goal.at;
  const distance = lead ? Math.round(lead.left) : goal.at ? Math.round(Math.hypot(goal.at[0] - me.x, goal.at[1] - me.z)) : 0;
  const bearing = target ? (-(Math.atan2(target[0] - me.x, target[1] - me.z) - me.yaw) * 180) / Math.PI : 0;

  // The vehicle within reach, if any.
  const at = (x: number, z: number) => Math.hypot(x - me.x, z - me.z);
  const handy = me.riding ? me.vehicle : at(me.bike[0], me.bike[1]) < 2.6 ? "sepeda" : (RIDES.find((k) => at(me.parked[k][0], me.parked[k][1]) < (k === "mobil" ? 3.2 : 2.6)) ?? null);
  const place = placeName(me.x, me.z);
  const prompt =
    !dialog && (near ? (near === "bench" ? (me.sitting ? "Berdiri" : "Duduk di lapau") : `Bicara dengan ${NPCS[near].name}`) : handy && !me.riding ? `Naik ${handy}` : null);

  const answer = (action: Action) => {
    playClick();
    useKampung.getState().answer(action);
    if (action === "next" || action.startsWith("buy:")) playScore();
    if (action.startsWith("play:")) {
      useKampung.setState({ visiting: true });
      useGame.getState().go(action === "play:kelereng" ? "modes" : "parok");
    }
  };

  return (
    <>
      <Look />
      <div className="safe-area pointer-events-none absolute inset-0">
        <div className={`relative flex h-full flex-col justify-between p-2 sm:p-3 ${touch ? "[padding-top:max(0.5rem,env(safe-area-inset-top))]" : ""}`}>
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-col items-start gap-1.5">
            <div className="pointer-events-auto flex items-center gap-2">
              <IconButton label="Menu jeda" onClick={() => useKampung.getState().open("pause")}>
                <Pause className="size-5" />
              </IconButton>
              <p data-testid="kampung-coins" className="flex items-center gap-1 rounded-full bg-cream/95 px-3 py-1 font-display text-wood shadow">
                <Coins className="size-4 text-[#e0a000]" /> {progress.coins}
              </p>
              {me.riding && (
                <p className="rounded-full bg-black/45 px-2 py-1 text-[11px] font-bold text-white capitalize">
                  <Bike className="mr-1 inline size-4" />
                  {me.vehicle}
                </p>
              )}
              {trouble > 0 && (
                <p data-testid="kampung-trouble" className="rounded-full bg-[#c62828] px-2 py-1 text-[11px] font-bold text-white">
                  Warga kesal {"●".repeat(trouble)}
                </p>
              )}
            </div>
            {(me.hp < 100 || me.foe) && (
              <div data-testid="kampung-hp" className="flex items-center gap-1.5">
                <span className="rounded-full bg-black/45 px-2 py-0.5 text-[10px] font-extrabold text-white">NYAWA</span>
                <div className="h-2 w-28 overflow-hidden rounded-full bg-black/45">
                  <div className="h-full bg-gradient-to-r from-[#c62828] to-[#ff6b4a]" style={{ width: `${me.hp}%` }} />
                </div>
                {me.foe && <span className="rounded-full bg-[#7a1f1f]/90 px-2 py-0.5 text-[10px] font-extrabold text-white">{me.foe}</span>}
              </div>
            )}
            {me.stamina < 0.99 && (
              <div className="h-1.5 w-32 overflow-hidden rounded-full bg-black/40" aria-label="Tenaga">
                <div className="h-full bg-[#7cd35a]" style={{ width: `${me.stamina * 100}%` }} />
              </div>
            )}
            {(me.tiger || me.energy < 0.99) && (
              <div data-testid="kampung-tiger" className="flex items-center gap-1.5">
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${me.tiger ? "bg-[#f58a21] text-white" : "bg-black/45 text-[#ffc94d]"}`}>HARIMAU</span>
                <div className="h-1.5 w-24 overflow-hidden rounded-full bg-black/45">
                  <div className="h-full bg-gradient-to-r from-[#f2761b] to-[#ffd54f]" style={{ width: `${me.energy * 100}%` }} />
                </div>
              </div>
            )}
            <p data-testid="kampung-goal" className={`flex max-w-[55vw] items-center gap-2 rounded-2xl bg-black/45 px-3 py-1 text-xs font-bold text-white sm:max-w-sm ${touch ? "short:max-w-[40vw] short:text-[11px] short:leading-tight" : ""}`}>
              {target && <ArrowUp className={`size-5 shrink-0 ${lead ? "text-[#4fc3f7]" : "text-[#ffd54f]"}`} style={{ transform: `rotate(${bearing}deg)` }} />}
              <span className={touch ? "short:line-clamp-2" : ""}>
                {goal.title && <b className="block text-[#ffd54f]">{goal.title}</b>}
                {goal.text}
                {target ? ` · ${distance} m` : ""}
              </span>
            </p>
            {me.prey && !me.foe && (
              <button
                type="button"
                data-testid="kampung-hunt"
                className="pointer-events-auto rounded-full border border-[#ff9d5c]/60 bg-[#5a1c10]/80 px-3 py-1 text-[11px] font-extrabold text-white active:scale-95"
                onClick={() => {
                  playClick();
                  useKampung.getState().setWaypoint(view.prey);
                }}
              >
                Cari siluman
              </button>
            )}
            {place && (
              <p data-testid="kampung-place" className="rounded-full bg-black/35 px-3 py-0.5 text-[11px] font-bold text-white">
                {place}
              </p>
            )}
          </div>
          <div className="text-right">
            <MiniMap me={me} />
            <p className="text-[8px] font-bold text-white drop-shadow">© OpenStreetMap contributors</p>
          </div>
        </div>

        {(me.charge > 0 || me.lift > 2.2) && (
          <div data-testid="kampung-power" className={`absolute ${touch ? "top-[33%]" : "bottom-[18%]"} left-1/2 flex w-44 -translate-x-1/2 flex-col items-center gap-1 text-center`}>
            {me.charge > 0 ? (
              <>
                <p className="rounded-full bg-black/55 px-3 py-0.5 text-[11px] font-extrabold text-[#ffc94d]">TENAGA HARIMAU</p>
                <div className="h-2 w-full overflow-hidden rounded-full bg-black/50">
                  <div className="h-full bg-gradient-to-r from-[#ffd54f] to-[#f2761b]" style={{ width: `${me.charge * 100}%` }} />
                </div>
              </>
            ) : (
              <p className="rounded-full bg-black/45 px-3 py-0.5 text-[11px] font-bold text-white">
                {me.gliding ? "MELUNCUR" : touch ? "Ketuk Glide" : "Tahan Shift untuk meluncur"} · {Math.round(me.lift)} m
              </p>
            )}
          </div>
        )}

        {note && (
          <p key={note.id} data-testid="kampung-note" className="toast font-display absolute top-[24%] left-1/2 max-w-[90vw] -translate-x-1/2 text-center text-base">
            {note.text}
          </p>
        )}

        {dialog ? (
          <div data-testid="kampung-dialog" className="scroll-area pointer-events-auto mx-auto max-h-[60%] w-full max-w-md overflow-y-auto rounded-3xl border-4 border-[#c79550] bg-cream p-3 shadow-2xl">
            <p className="font-display text-wood">{dialog.name}</p>
            <p className="mb-2 text-sm font-bold text-wood/80">{dialog.text}</p>
            <div className="flex flex-wrap gap-2">
              {dialog.options.map((o) => (
                <Button key={o.label} className="!py-1.5 !text-sm" variant={o.action === "close" ? undefined : "primary"} onClick={() => answer(o.action)}>
                  {o.label}
                </Button>
              ))}
            </div>
          </div>
        ) : touch ? (
          <div className="flex items-end justify-between gap-1">
            <div className="flex flex-col items-start gap-2 short:flex-row-reverse short:items-end">
              <div className="flex flex-col items-start gap-2">
              {near && <TouchPill testid="kampung-talk" label={prompt || "Bicara"} onTap={() => useKampung.getState().interact()} />}
              {handy && <TouchPill testid="kampung-bike" label={me.riding ? "Turun" : `Naik ${handy}`} onTap={() => (view.mount = true)} />}
              {(me.holding || me.canPick) && !near && <TouchPill testid="kampung-pick" label={me.holding ? "Lempar" : "Ambil"} onTap={() => (view.use = true)} />}
              </div>
              <Joystick />
            </div>
            <TouchControls riding={me.riding} airborne={me.lift > 1} gliding={me.gliding} tiger={me.tiger} energy={me.energy} />
          </div>
        ) : (
          <div className="flex items-end justify-between gap-2">
            <p className="rounded-full bg-black/35 px-3 py-1 text-[11px] font-bold text-white">
              V tangkis (tepat waktu: counter) · Z elak · U Raja Harimau (tenaga penuh) · WASD lari · C jalan · Shift sprint (tahan: super sprint; ke dinding: wall run) · Spasi lompat (tahan: super jump) · Shift di udara: meluncur · X air dash · J pukul · K tendang · L cakar · G ground smash · T tenaga harimau · E interaksi · F naik/turun · H klakson · M peta · Esc menu
            </p>
            <div className="pointer-events-auto flex flex-wrap items-end justify-end gap-2">
              {near && (
                <Button variant="green" data-testid="kampung-talk" onClick={() => useKampung.getState().interact()}>
                  {near === "bench" ? <Armchair className="size-5" /> : <MessageCircle className="size-5" />} {prompt}
                </Button>
              )}
              {handy && (
                <Button data-testid="kampung-bike" onClick={() => (view.mount = true)}>
                  <Bike className="size-5" /> {me.riding ? "Turun" : `Naik ${handy}`}
                </Button>
              )}
              {(me.holding || me.canPick) && !near && (
                <Button data-testid="kampung-pick" variant="green" onClick={() => (view.use = true)}>
                  {me.holding ? "Lempar" : "Ambil"}
                </Button>
              )}
              {!me.riding && (
                <>
                  <Button className="!px-4" data-testid="kampung-punch" onClick={() => (view.attack = "pukul")}>
                    Pukul
                  </Button>
                  <Button className="!px-4" data-testid="kampung-kick" onClick={() => (view.attack = "tendang")}>
                    Tendang
                  </Button>
                  <Button className="!px-4" data-testid="kampung-claw" onClick={() => (view.attack = "cakar")}>
                    Cakar
                  </Button>
                  <Button className="!px-4" data-testid="kampung-smash" onClick={() => (view.smash = true)}>
                    Gempur
                  </Button>
                  <Button className="!px-4" data-testid="kampung-surge" variant={me.tiger ? "primary" : undefined} onClick={() => (view.surge = true)}>
                    Harimau
                  </Button>
                  {me.energy >= 0.95 && (
                    <Button className="!px-4" data-testid="kampung-ultimate" variant="primary" onClick={() => (view.ultimate = true)}>
                      Raja Harimau
                    </Button>
                  )}
                  {me.lift > 1 && (
                    <Button className="!px-4" data-testid="kampung-dash" onClick={() => (view.dash = true)}>
                      Dash
                    </Button>
                  )}
                </>
              )}
            </div>
          </div>
        )}
        </div>
      </div>
      {panel === "map" && <BigMap />}
      {panel === "pause" && <KampungMenu />}
    </>
  );
}
