/**
 * Everyone and everything in the village that can be struck or must get out of
 * the way. The scene announces blows; each one decides how to take it.
 */
import { useFrame } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import type * as THREE from "three";
import { MOVES, reaches, type Move } from "@/shared/kampung/combat";
import { kampungView as view } from "@/store/kampung";

export type Kind = "dewasa" | "anak" | "lansia" | "benda";

export interface Actor {
  kind: Kind;
  at: () => readonly [number, number];
  radius: number;
  /** Away from the blow, with its strength (0 = only jumping clear). */
  react: (dx: number, dz: number, power: number) => void;
}

const actors = new Set<Actor>();

export function join(actor: Actor) {
  actors.add(actor);
  return () => void actors.delete(actor);
}

/** Lands a blow. Grown-ups and things are hit; children and the old only jump clear. */
export function strike(move: Move, x: number, z: number, heading: number, further = 0, harder = 0) {
  const hit: Kind[] = [];
  for (const actor of actors) {
    const [ax, az] = actor.at();
    if (!reaches(move, [x, z], heading, [ax, az], actor.radius + further)) continue;
    const d = Math.hypot(ax - x, az - z) || 1;
    const spared = actor.kind === "anak" || actor.kind === "lansia";
    actor.react((ax - x) / d, (az - z) / d, spared ? 0 : MOVES[move].power + harder);
    hit.push(actor.kind);
  }
  return hit;
}

/**
 * Makes the person inside `body` take blows and step out of the way of anything
 * moving fast. `body` is a group inside the one that places them.
 */
export function useReaction(kind: Kind, at: () => readonly [number, number]) {
  const body = useRef<THREE.Group>(null);
  const state = useRef({ t: 9, dx: 0, dz: 0, power: 0 });
  const where = useRef(at);
  useEffect(() => {
    where.current = at;
  });
  useEffect(
    () => join({ kind, radius: 0.3, at: () => where.current(), react: (dx, dz, power) => Object.assign(state.current, { t: 0, dx, dz, power }) }),
    [kind],
  );
  useFrame((_, delta) => {
    const s = state.current;
    const b = body.current;
    if (!b) return;
    // A vehicle bearing down: hop clear rather than be run over.
    if (view.riding && view.speed > 2.5 && s.t > 0.5) {
      const [x, z] = where.current();
      const [dx, dz] = [x - view.x, z - view.z];
      const d = Math.hypot(dx, dz);
      if (d < 2.4) {
        const [fx, fz] = [Math.sin(view.heading), Math.cos(view.heading)];
        const side = fx * dz - fz * dx > 0 ? 1 : -1;
        Object.assign(s, { t: 0, dx: -fz * side, dz: fx * side, power: 0 });
      }
    }
    if (s.t > 1.4) {
      b.position.set(0, 0, 0);
      b.rotation.x = 0;
      return;
    }
    s.t += delta;
    const out = Math.min(1, s.t * 6) * Math.max(0, Math.min(1, (1.4 - s.t) * 2.5));
    const push = s.power ? 0.25 + s.power * 0.18 : 0.9;
    // World offset turned into the frame of the parent group.
    const turn = -(b.parent?.rotation.y ?? 0);
    const [wx, wz] = [s.dx * push * out, s.dz * push * out];
    b.position.set(wx * Math.cos(turn) + wz * Math.sin(turn), Math.max(0, Math.sin(Math.min(1, s.t * 3) * Math.PI)) * (s.power ? 0.08 : 0.3), -wx * Math.sin(turn) + wz * Math.cos(turn));
    b.rotation.x = s.power ? -0.12 * s.power * out : 0;
  });
  return body;
}
