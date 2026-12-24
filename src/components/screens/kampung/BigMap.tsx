"use client";

/** The whole village: drag to move, wheel or buttons to zoom, tap to be led there. */
import { Crosshair, Minus, Plus, X } from "lucide-react";
import { useRef, useState } from "react";
import { Button, IconButton } from "@/components/ui/Button";
import { playClick } from "@/lib/audio";
import { MAIN, MISSIONS, NPCS, objective, offers, wanted, type NpcId } from "@/shared/kampung/missions";
import { PLACES, type Accuracy } from "@/shared/kampung/places";
import type { Point } from "@/shared/kampung/terrain";
import { BOUNDS } from "@/shared/kampung/world";
import { kampungView as view, useKampung } from "@/store/kampung";
import { line, MapArt } from "./MapArt";

const STATUS: Record<Accuracy, string> = { verified: "terverifikasi", approximate: "perkiraan", unverified: "belum terverifikasi" };

export function BigMap() {
  const progress = useKampung((s) => s.progress);
  const waypoint = useKampung((s) => s.waypoint);
  const path = useKampung((s) => s.path);
  const [camera, setCamera] = useState(() => ({ x: view.x, z: view.z, span: 420 }));
  const [me] = useState(() => ({ x: view.x, z: view.z, yaw: view.yaw, bike: view.bike }));
  const svg = useRef<SVGSVGElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const moved = useRef(0);
  const goal = objective(progress).at;

  const zoom = (factor: number) => setCamera((c) => ({ ...c, span: Math.max(140, Math.min(1500, c.span * factor)) }));
  const world = (clientX: number, clientY: number): Point => {
    const at = new DOMPoint(clientX, clientY).matrixTransform(svg.current!.getScreenCTM()!.inverse());
    return [at.x, at.y];
  };
  const choose = (at: Point) => {
    playClick();
    useKampung.getState().setWaypoint([Math.max(BOUNDS.minX, Math.min(BOUNDS.maxX, at[0])), Math.max(BOUNDS.minZ, Math.min(BOUNDS.maxZ, at[1]))]);
  };
  // Marks and words keep their size on screen while the map zooms.
  const u = camera.span / 420;

  return (
    <div data-testid="kampung-bigmap" className="pointer-events-auto absolute inset-0 flex flex-col gap-2 bg-[#2b1b10]/95 p-2 sm:p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="font-display text-lg text-cream">Peta Guguak Tinggi</p>
        <div className="flex gap-1.5">
          <IconButton label="Perbesar peta" onClick={() => zoom(0.75)}>
            <Plus className="size-5" />
          </IconButton>
          <IconButton label="Perkecil peta" onClick={() => zoom(1.33)}>
            <Minus className="size-5" />
          </IconButton>
          <IconButton label="Ke posisiku" onClick={() => setCamera((c) => ({ ...c, x: view.x, z: view.z }))}>
            <Crosshair className="size-5" />
          </IconButton>
          <IconButton label="Tutup peta" onClick={() => useKampung.getState().open(null)}>
            <X className="size-5" />
          </IconButton>
        </div>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-2 sm:flex-row short:flex-row">
        <svg
          ref={svg}
          viewBox={`${camera.x - camera.span / 2} ${camera.z - camera.span / 2} ${camera.span} ${camera.span}`}
          className="min-h-0 flex-1 cursor-crosshair touch-none rounded-2xl border-3 border-[#c79550] bg-[#e4dfc6] select-none"
          onWheel={(e) => zoom(e.deltaY > 0 ? 1.15 : 0.87)}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            if (!pointers.current.size) moved.current = 0;
            pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          }}
          onPointerMove={(e) => {
            const last = pointers.current.get(e.pointerId);
            if (!last) return;
            const next = { x: e.clientX, y: e.clientY };
            const others = [...pointers.current].filter(([id]) => id !== e.pointerId);
            if (others.length) {
              // Two fingers: pinch.
              const [, o] = others[0];
              moved.current += 99;
              zoom(Math.hypot(last.x - o.x, last.y - o.y) / Math.max(1, Math.hypot(next.x - o.x, next.y - o.y)));
            } else {
              const [ax, az] = world(last.x, last.y);
              const [bx, bz] = world(next.x, next.y);
              moved.current += Math.hypot(next.x - last.x, next.y - last.y);
              setCamera((c) => ({ ...c, x: c.x - (bx - ax), z: c.z - (bz - az) }));
            }
            pointers.current.set(e.pointerId, next);
          }}
          onPointerUp={(e) => {
            pointers.current.delete(e.pointerId);
            if (moved.current < 8) choose(world(e.clientX, e.clientY));
          }}
          onPointerCancel={(e) => pointers.current.delete(e.pointerId)}
        >
          <MapArt />
          {path && <path d={line(path)} fill="none" stroke="#1e88e5" strokeWidth={5 * u} strokeDasharray={`${9 * u} ${5 * u}`} strokeLinejoin="round" />}
          {PLACES.map((p) => (
            <g key={p.id}>
              <circle cx={p.at[0]} cy={p.at[1]} r={4 * u} fill={p.status === "verified" ? "#1b5e20" : "#f58a21"} stroke="white" strokeWidth={1.2 * u} />
              <text x={p.at[0]} y={p.at[1] - 7 * u} textAnchor="middle" fontSize={10 * u} fontWeight="bold" fill="#2b1b10" stroke="white" strokeWidth={2.6 * u} paintOrder="stroke">
                {p.name}
              </text>
            </g>
          ))}
          {(Object.keys(NPCS) as NpcId[]).map((id) => {
            const [x, z] = NPCS[id].at;
            return wanted(progress, id) ? (
              <text key={id} x={x} y={z + 5 * u} textAnchor="middle" fontSize={17 * u} fontWeight="900" fill="#ffb300" stroke="#4a2c10" strokeWidth={3 * u} paintOrder="stroke">
                !
              </text>
            ) : (
              <circle key={id} cx={x} cy={z} r={2.6 * u} fill="#1e88e5" />
            );
          })}
          <rect x={me.bike[0] - 4 * u} y={me.bike[1] - 4 * u} width={8 * u} height={8 * u} rx={2 * u} fill="#00897b" stroke="white" strokeWidth={1.4 * u} />
          {goal && <circle cx={goal[0]} cy={goal[1]} r={7 * u} fill="none" stroke="#e53935" strokeWidth={3 * u} />}
          {waypoint && <circle cx={waypoint[0]} cy={waypoint[1]} r={8 * u} fill="#29b6f6" stroke="white" strokeWidth={2.4 * u} />}
          <path d="M0 -11 L7 8 L0 4 L-7 8 Z" fill="#111" stroke="white" strokeWidth={1.4} transform={`translate(${me.x} ${me.z}) rotate(${180 - (me.yaw * 180) / Math.PI}) scale(${u})`} />
        </svg>

        <div className="scroll-area flex max-h-[30%] shrink-0 flex-col gap-1 overflow-y-auto rounded-2xl bg-cream p-2 sm:max-h-none sm:w-60 short:max-h-none short:w-52">
          <p className="text-[11px] font-bold text-wood/70">Ketuk peta atau pilih tujuan. Hijau: terverifikasi, jingga: perkiraan.</p>
          {waypoint && (
            <Button variant="ghost" className="!py-1 !text-xs" onClick={() => useKampung.getState().setWaypoint(null)}>
              Hapus tujuan
            </Button>
          )}
          {goal && (
            <Button className="!py-1.5 !text-sm" variant="primary" onClick={() => choose(goal)}>
              Tujuan misi
            </Button>
          )}
          <Button className="!py-1.5 !text-sm" onClick={() => choose([view.bike[0], view.bike[1]])}>
            Sepedaku
          </Button>
          {PLACES.map((p) => (
            <button key={p.id} type="button" className="rounded-xl bg-white/70 px-2 py-1 text-left text-xs font-bold text-wood hover:bg-white" onClick={() => choose(p.at)}>
              {p.name}
              <span className="block text-[9px] font-bold text-wood/50">{STATUS[p.status]}</span>
            </button>
          ))}
          {(Object.keys(NPCS) as NpcId[])
            .filter((id) => offers(progress, id).some((m) => !progress.done.includes(m)))
            .map((id) => (
              <button key={id} type="button" className="rounded-xl bg-[#ffe9a8] px-2 py-1 text-left text-xs font-bold text-wood" onClick={() => choose(NPCS[id].at)}>
                ! {NPCS[id].name}
                <span className="block text-[9px] text-wood/60">
                  {offers(progress, id).some((m) => MAIN.includes(m)) ? "Misi utama: " : "Misi: "}
                  {MISSIONS[offers(progress, id).find((m) => !progress.done.includes(m))!].title}
                </span>
              </button>
            ))}
          <p className="text-[9px] font-bold text-wood/50">Data jalan & bangunan © OpenStreetMap contributors</p>
        </div>
      </div>
    </div>
  );
}
