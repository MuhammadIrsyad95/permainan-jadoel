"use client";

/** Things put out to be hit: straw sacks on posts, and stacks of tins. */
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { Builder } from "@/game/environment/builder";
import * as sound from "@/lib/audio";
import { FIELD, LAPAU } from "@/shared/kampung/places";
import { groundY, type Point } from "@/shared/kampung/terrain";
import { insideSolid, resolve } from "@/shared/kampung/world";
import { kampungView as view, useKampung } from "@/store/kampung";
import { join, strike } from "./actors";

const build = (draw: (b: Builder) => void) => {
  const b = new Builder();
  draw(b);
  return b.build();
};

function Sack({ at, material, post, bag }: { at: Point; material: THREE.Material; post: THREE.BufferGeometry; bag: THREE.BufferGeometry }) {
  const hang = useRef<THREE.Group>(null);
  const swing = useRef({ x: 0, z: 0, vx: 0, vz: 0 });
  useEffect(
    () =>
      join({
        kind: "benda",
        radius: 0.35,
        at: () => at,
        react: (dx, dz, power) => {
          swing.current.vx += dx * power * 2.4;
          swing.current.vz += dz * power * 2.4;
          sound.playThud(power);
        },
      }),
    [at],
  );
  useFrame((_, raw) => {
    const s = swing.current;
    const delta = Math.min(raw, 0.05);
    s.vx += (-s.x * 22 - s.vx * 1.8) * delta;
    s.vz += (-s.z * 22 - s.vz * 1.8) * delta;
    s.x += s.vx * delta;
    s.z += s.vz * delta;
    // Hung from the arm: swinging towards +x turns about z, and towards +z about -x.
    hang.current?.rotation.set(-s.z, 0, s.x);
  });
  return (
    <group position={[at[0], groundY(at[0], at[1]), at[1]]}>
      <mesh geometry={post} material={material} castShadow />
      <group ref={hang} position-y={2}>
        <mesh geometry={bag} material={material} castShadow />
      </group>
    </group>
  );
}

function Tins({ at, material, tin }: { at: Point; material: THREE.Material; tin: THREE.BufferGeometry }) {
  const group = useRef<THREE.Group>(null);
  const flight = useRef<{ t: number; v: [number, number, number][] }>({ t: 9, v: [] });
  const home = useMemo(() => [[-0.2, 0.11, 0], [0, 0.11, 0], [0.2, 0.11, 0], [-0.1, 0.34, 0], [0.1, 0.34, 0], [0, 0.57, 0]] as const, []);
  useEffect(
    () =>
      join({
        kind: "benda",
        radius: 0.4,
        at: () => at,
        react: (dx, dz, power) => {
          if (flight.current.t < 6) return;
          flight.current = { t: 0, v: home.map((_, i) => [dx * (2 + power) + Math.sin(i * 5) * 1.2, 2 + power * 0.7 + (i % 3), dz * (2 + power) + Math.cos(i * 3) * 1.2]) };
          sound.playTins();
        },
      }),
    [at, home],
  );
  useFrame((_, delta) => {
    const f = flight.current;
    const g = group.current;
    if (!g || f.t > 6.1) return;
    f.t += delta;
    // Stacked up again after a while.
    const down = f.t < 6;
    g.children.forEach((c, i) => {
      const [hx, hy, hz] = home[i];
      if (!down) {
        c.position.set(hx, hy, hz);
        c.rotation.set(0, 0, 0);
        return;
      }
      const [vx, vy, vz] = f.v[i];
      const t = Math.min(f.t, (vy + Math.sqrt(vy * vy + 2 * 14 * hy)) / 14);
      c.position.set(hx + vx * t, Math.max(0.08, hy + vy * t - 7 * t * t), hz + vz * t);
      c.rotation.set(t * 9 + i, 0, t * 7);
    });
  });
  return (
    <group ref={group} position={[at[0], groundY(at[0], at[1]), at[1]]}>
      {home.map((p, i) => (
        <mesh key={i} geometry={tin} material={material} position={[p[0], p[1], p[2]]} />
      ))}
    </group>
  );
}

/** A husk of coconut lying about: pick it up, throw it. */
function Husk({ at, material, husk }: { at: Point; material: THREE.Material; husk: THREE.BufferGeometry }) {
  const mesh = useRef<THREE.Mesh>(null);
  const state = useRef({ mode: "lying" as "lying" | "held" | "flying", x: at[0], z: at[1], y: 0, vy: 0, heading: 0, hit: false });
  useFrame((_, raw) => {
    const s = state.current;
    const delta = Math.min(raw, 0.05);
    const gap = Math.hypot(view.x - s.x, view.z - s.z);
    if (s.mode === "lying") {
      const within = gap < 1.5 && !view.riding && !view.holding;
      if (within) view.canPick = true;
      if (within && view.use) {
        view.use = false;
        view.holding = true;
        s.mode = "held";
      }
    } else if (s.mode === "held") {
      const [fx, fz] = [Math.sin(view.heading), Math.cos(view.heading)];
      s.x = view.x + fx * 0.25 - fz * 0.28;
      s.z = view.z + fz * 0.25 + fx * 0.28;
      s.y = 0.75;
      if (view.use || view.riding || view.attack) {
        view.use = false;
        view.attack = null;
        view.holding = false;
        Object.assign(s, { mode: "flying", heading: view.heading, vy: 3.2, hit: false, y: 1.1 });
        sound.playSwish();
      }
    } else {
      const [fx, fz] = [Math.sin(s.heading), Math.cos(s.heading)];
      s.vy -= 12 * delta;
      s.y += s.vy * delta;
      const [nx, nz] = [s.x + fx * 11 * delta, s.z + fz * 11 * delta];
      if (!insideSolid(nx, nz)) [s.x, s.z] = [nx, nz];
      if (!s.hit && s.y < 1.8) {
        const struck = strike("pukul", s.x - fx * 0.9, s.z - fz * 0.9, s.heading);
        if (struck.length) {
          s.hit = true;
          sound.playThud(1);
          if (struck.includes("dewasa")) useKampung.getState().misbehaved();
        }
      }
      if (s.y <= 0.12) {
        s.y = 0.12;
        s.mode = "lying";
      }
    }
    const m = mesh.current;
    if (!m) return;
    m.position.set(s.x, groundY(s.x, s.z) + (s.mode === "lying" ? 0.14 : s.y), s.z);
    if (s.mode === "flying") m.rotation.x += delta * 12;
  });
  return <mesh ref={mesh} geometry={husk} material={material} castShadow />;
}

/** After every husk has had its turn, forgets the press nobody took. */
function Settle() {
  useFrame(() => {
    view.use = false;
    view.canPickShown = view.canPick;
    view.canPick = false;
  });
  return null;
}

export function Targets({ material }: { material: THREE.Material }) {
  const parts = useMemo(
    () => ({
      post: build((b) => {
        b.box([0.14, 2.4, 0.14], "#6a5440", { p: [0, 1.2, -0.7] });
        b.box([0.1, 0.1, 0.9], "#6a5440", { p: [0, 2.3, -0.3] });
      }),
      bag: build((b) => {
        b.box([0.03, 0.5, 0.03], "#3a2a1c", { p: [0, 0.05, 0] });
        b.cylinder(0.26, 0.3, 0.85, "#b99a5e", { p: [0, -0.62, 0] }, 9);
        b.cylinder(0.31, 0.31, 0.09, "#7d5f34", { p: [0, -0.45, 0] }, 9);
        b.cylinder(0.31, 0.31, 0.09, "#7d5f34", { p: [0, -0.85, 0] }, 9);
      }),
      husk: build((b) => {
        b.blob(0.15, "#7a5230", {}, 1);
        b.blob(0.07, "#a8804f", { p: [0.08, 0.08, 0] });
      }),
      tin: build((b) => {
        b.cylinder(0.085, 0.085, 0.22, "#c0c4c8", {}, 8);
        b.cylinder(0.088, 0.088, 0.09, "#c0392b", {}, 8);
      }),
    }),
    [],
  );
  useEffect(() => () => Object.values(parts).forEach((g) => g.dispose()), [parts]);
  const spots = useMemo(
    () => ({
      husks: [resolve(FIELD.x - FIELD.w / 2 - 4, FIELD.z + 1, 0.4), resolve(LAPAU[0] + 11, LAPAU[1] + 6, 0.4), resolve(24, 30, 0.4)],
      sacks: [resolve(FIELD.x - FIELD.w / 2 - 2, FIELD.z + 4, 1), resolve(FIELD.x - FIELD.w / 2 - 2, FIELD.z + 7, 1), resolve(LAPAU[0] + 9, LAPAU[1] - 2, 1)],
      tins: [resolve(FIELD.x - FIELD.w / 2 - 2, FIELD.z - 2, 0.6), resolve(LAPAU[0] + 8, LAPAU[1] + 2, 0.6)],
    }),
    [],
  );
  return (
    <group>
      {spots.sacks.map((at, i) => (
        <Sack key={i} at={at} material={material} post={parts.post} bag={parts.bag} />
      ))}
      {spots.husks.map((at, i) => (
        <Husk key={i} at={at} material={material} husk={parts.husk} />
      ))}
      {spots.tins.map((at, i) => (
        <Tins key={i} at={at} material={material} tin={parts.tin} />
      ))}
      <Settle />
    </group>
  );
}
