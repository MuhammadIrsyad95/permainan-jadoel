"use client";

/** The foes in the flesh: where they haunt, their bodies, and how each phase of a fight looks. Rules in shared/kampung/foes. */
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { MOVES, reaches, type Move } from "@/shared/kampung/combat";
import { FOES, hurtFoe, spawn, type Foe, type FoeKind, type Struck } from "@/shared/kampung/foes";
import { groundY } from "@/shared/kampung/terrain";
import { onRoad } from "@/shared/kampung/world";
import { heroMaterial, Smooth } from "./heroBody";

/** Out in the quieter places, well away from the mosque yard. */
const HAUNTS: [FoeKind, number, number][] = [
  ["kera", 235, 96],
  ["kera", 244, 108],
  ["bayangan", -150, 0],
  ["bayangan", 120, 150],
  ["cindaku", 420, 220],
];

const haunt = () => HAUNTS.map(([kind, x, z]) => spawn(kind, onRoad(x, z)));

export const arena = {
  foes: [] as Foe[],
  reset() {
    this.foes = haunt();
  },
  /** A blow from (x, z) towards `heading`; says what became of each foe it reached. */
  strike(move: Move, x: number, z: number, heading: number, bonus: number): Struck[] {
    const hits: Struck[] = [];
    for (const foe of this.foes) {
      if (!reaches(move, [x, z], heading, [foe.x, foe.z], FOES[foe.kind].radius)) continue;
      const result = hurtFoe(foe, move, MOVES[move].power + bonus, Math.random());
      if (!result) continue;
      hits.push(result);
      // Thrown back a little.
      if (result === "kena" && foe.kind !== "cindaku") {
        foe.x += Math.sin(heading) * 0.45;
        foe.z += Math.cos(heading) * 0.45;
      }
    }
    return hits;
  },
  /** The closest one still standing. */
  nearest(x: number, z: number) {
    let best: { foe: Foe; d: number } | null = null;
    for (const foe of this.foes) {
      if (foe.phase === "down") continue;
      const d = Math.hypot(foe.x - x, foe.z - z);
      if (!best || d < best.d) best = { foe, d };
    }
    return best;
  },
};

interface Shape {
  hip: number;
  torso: number;
  wide: number;
  head: number;
  arm: number;
  lean: number;
  skin: string;
  belly: string;
  trim: string;
  eyes: [number, number, number];
}

const SHAPES: Record<FoeKind, Shape> = {
  kera: { hip: 0.45, torso: 0.46, wide: 0.19, head: 0.16, arm: 0.6, lean: 0.4, skin: "#6d4223", belly: "#c49a66", trim: "#3a2313", eyes: [3, 0.5, 0.1] },
  bayangan: { hip: 0.78, torso: 0.54, wide: 0.2, head: 0.125, arm: 0.6, lean: 0.08, skin: "#1d1728", belly: "#2b2140", trim: "#8e3fd1", eyes: [1.6, 0.5, 3.2] },
  cindaku: { hip: 0.92, torso: 0.82, wide: 0.38, head: 0.23, arm: 0.92, lean: 0.24, skin: "#b9601c", belly: "#ead3a4", trim: "#1c120c", eyes: [3.2, 2.2, 0.2] },
};

function body(kind: FoeKind) {
  const s = SHAPES[kind];
  const beast = kind !== "bayangan";
  const make = (draw: (b: Smooth) => void) => {
    const b = new Smooth();
    draw(b);
    return b.build();
  };
  return {
    torso: make((b) => {
      b.limb(s.wide, s.wide * 0.7, s.torso * 0.75, s.skin, { p: [0, s.torso, 0] }, 18);
      b.ball(s.wide * 0.8, s.belly, { p: [0, s.torso * 0.5, s.wide * 0.4], s: [0.9, 1.3, 0.55] });
      if (kind === "cindaku") for (const y of [0.3, 0.55, 0.8]) b.add(new THREE.TorusGeometry(s.wide * 0.93, 0.028, 6, 24, Math.PI * 1.1), s.trim, { p: [0, s.torso * y, 0], r: [Math.PI / 2, 0, Math.PI * 0.95] });
      if (kind === "bayangan") b.add(new THREE.TorusGeometry(s.wide * 0.78, 0.035, 6, 24), s.trim, { p: [0, s.torso * 0.22, 0], r: [Math.PI / 2, 0, 0], s: [1, 0.8, 1] });
      if (beast) b.limb(0.045, 0.02, s.hip * 1.1, s.skin, { p: [0, 0.05, -s.wide * 0.7], r: [0.9, 0, 0] }, 8);
    }),
    head: make((b) => {
      b.ball(s.head, s.skin, { p: [0, s.head, 0] }, 20);
      if (beast) {
        b.ball(s.head * 0.55, s.belly, { p: [0, s.head * 0.65, s.head * 0.72], s: [1.1, 0.8, 0.9] });
        b.ball(s.head * 0.14, s.trim, { p: [0, s.head * 0.85, s.head * 1.22] }, 8);
        for (const side of [-1, 1]) b.add(new THREE.ConeGeometry(s.head * 0.3, s.head * 0.55, 8), kind === "cindaku" ? s.trim : s.belly, { p: [side * s.head * 0.72, s.head * 1.75, 0], r: [0, 0, -side * 0.45] });
      } else {
        // A dark headcloth and a mask over the mouth.
        b.ball(s.head * 1.08, "#0f0b16", { p: [0, s.head * 1.18, -s.head * 0.08], s: [1, 0.8, 1] });
        b.ball(s.head * 0.8, s.trim, { p: [0, s.head * 0.62, s.head * 0.36], s: [1, 0.62, 0.9] });
      }
    }),
    arm: make((b) => {
      b.limb(s.wide * 0.34, s.wide * 0.24, s.arm * 0.55, s.skin);
      b.limb(s.wide * 0.26, s.wide * 0.2, s.arm * 0.4, s.skin, { p: [0, -s.arm * 0.53, 0] });
      b.ball(s.wide * 0.3, beast ? s.belly : s.trim, { p: [0, -s.arm, 0], s: [0.9, 1.1, 1] }, 10);
      if (beast) for (const k of [-1, 0, 1]) b.add(new THREE.ConeGeometry(s.wide * 0.06, s.wide * 0.34, 5), "#e8dcc0", { p: [k * s.wide * 0.14, -s.arm - s.wide * 0.3, s.wide * 0.12], r: [Math.PI - 0.3, 0, 0] });
    }),
    leg: make((b) => {
      b.limb(s.wide * 0.45, s.wide * 0.3, s.hip * 0.45, s.skin);
      b.limb(s.wide * 0.3, s.wide * 0.2, s.hip * 0.42, s.skin, { p: [0, -s.hip * 0.47, 0] });
      b.ball(s.wide * 0.32, beast ? s.belly : "#120d1c", { p: [0, -s.hip + s.wide * 0.2, s.wide * 0.22], s: [1, 0.6, 1.6] }, 10);
    }),
  };
}

function Creature({ index, kind }: { index: number; kind: FoeKind }) {
  const s = SHAPES[kind];
  const root = useRef<THREE.Group>(null);
  const trunk = useRef<THREE.Group>(null);
  const limbs = useRef<(THREE.Group | null)[]>([]);
  const warn = useRef<THREE.Mesh>(null);
  const bar = useRef<THREE.Group>(null);
  const life = useRef<THREE.Mesh>(null);
  const phase = useRef(0);
  const was = useRef([0, 0]);
  const assets = useMemo(() => ({ parts: body(kind), material: heroMaterial(), ring: new THREE.RingGeometry(0.86, 1, 40).rotateX(-Math.PI / 2) }), [kind]);
  useEffect(
    () => () => {
      Object.values(assets.parts).forEach((g) => g.dispose());
      assets.material.dispose();
      assets.ring.dispose();
    },
    [assets],
  );

  useFrame(({ camera }, delta) => {
    const foe = arena.foes[index];
    const group = root.current;
    if (!foe || !group || !trunk.current) return;
    const data = FOES[kind];
    // Far off, or long fallen, there is nothing to draw.
    const gone = foe.phase === "down" && foe.t > 3;
    const seen = !gone && Math.hypot(camera.position.x - foe.x, camera.position.z - foe.z) < 90;
    group.visible = seen;
    if (bar.current) bar.current.visible = seen && foe.phase !== "down" && foe.phase !== "idle";
    if (warn.current) warn.current.visible = seen && foe.phase === "windup";
    if (!seen) return;

    const y = groundY(foe.x, foe.z);
    group.position.set(foe.x, y, foe.z);
    group.rotation.y = foe.heading;
    const gait = Math.min(1, Math.hypot(foe.x - was.current[0], foe.z - was.current[1]) / Math.max(delta, 0.001) / data.speed);
    was.current = [foe.x, foe.z];
    phase.current += delta * (4 + gait * 8);
    const stride = Math.sin(phase.current) * gait;

    const u = foe.phase === "windup" ? Math.min(1, foe.t / data.windup) : 0;
    const blow = foe.phase === "strike" ? Math.min(1, foe.t / 0.14) : 0;
    let lean = s.lean + gait * 0.18;
    let arms = [-stride * 0.8, stride * 0.8];
    let spread = 0.22;
    if (foe.phase === "windup") [lean, arms, spread] = [s.lean - 0.45 * u, [-2.7 * u, -2.2 * u], 0.55];
    if (foe.phase === "strike") [lean, arms] = [s.lean + 0.55 * blow, [-2.7 + 2.2 * blow, -2.2 + 1.6 * blow]];
    if (foe.phase === "recover") [lean, arms] = [s.lean + 0.4, [-0.3, -0.3]];
    if (foe.phase === "guard") [lean, arms, spread] = [s.lean + 0.1, [-1.75, -1.75], -0.35];
    if (foe.phase === "hurt") [lean, arms, spread] = [s.lean - 0.5, [0.5, 0.5], 0.7];
    if (foe.phase === "stagger") [lean, arms, spread] = [s.lean - 0.3 + Math.sin(foe.t * 9) * 0.18, [0.2, 0.2], 0.9];
    const ease = (from: number, to: number) => THREE.MathUtils.damp(from, to, 18, delta);
    trunk.current.rotation.x = ease(trunk.current.rotation.x, lean);
    // Felled, it goes over backwards and sinks away.
    const fallen = foe.phase === "down" ? Math.min(1, foe.t / 0.6) : 0;
    group.rotation.x = -fallen * 1.45;
    group.position.y = y - (foe.phase === "down" ? Math.max(0, foe.t - 1.6) * 0.5 : 0);
    limbs.current.forEach((limb, i) => {
      if (!limb) return;
      const side = i % 2 ? 1 : -1;
      if (i < 2) {
        limb.rotation.x = ease(limb.rotation.x, arms[i]);
        limb.rotation.z = ease(limb.rotation.z, side * spread);
      } else limb.rotation.x = ease(limb.rotation.x, stride * side * 0.7);
    });
    // Struck, it flashes.
    const flash = foe.phase === "hurt" ? Math.max(0, 1 - foe.t / 0.25) : foe.phase === "down" ? Math.max(0, 1 - foe.t) : 0;
    assets.material.emissive.setRGB(flash * 0.9, flash * 0.45, flash * 0.1);

    const top = s.hip + s.torso + s.head * 2 + 0.3;
    if (bar.current) {
      bar.current.position.set(foe.x, y + top, foe.z);
      bar.current.quaternion.copy(camera.quaternion);
    }
    if (life.current) {
      const left = foe.hp / data.hp;
      life.current.scale.x = Math.max(0.001, left);
      life.current.position.x = -(1 - left) * 0.45;
    }
    if (warn.current) {
      warn.current.position.set(foe.x, y + 0.14, foe.z);
      // The ring closes in as the blow comes.
      warn.current.scale.setScalar(data.reach * (1.5 - u * 0.5));
    }
  });

  const limb = (i: number) => (node: THREE.Group | null) => {
    limbs.current[i] = node;
  };
  return (
    <>
      <group ref={root}>
        <group ref={trunk} position-y={s.hip}>
          <mesh geometry={assets.parts.torso} material={assets.material} castShadow />
          <group position-y={s.torso}>
            <mesh geometry={assets.parts.head} material={assets.material} castShadow />
            {[-1, 1].map((side) => (
              <mesh key={side} position={[side * s.head * 0.36, s.head * 1.08, s.head * 0.93]}>
                <sphereGeometry args={[s.head * 0.1, 8, 6]} />
                <meshBasicMaterial color={s.eyes} />
              </mesh>
            ))}
          </group>
          {[-1, 1].map((side, i) => (
            <group key={side} ref={limb(i)} position={[side * s.wide * 1.15, s.torso * 0.9, 0]}>
              <mesh geometry={assets.parts.arm} material={assets.material} castShadow />
            </group>
          ))}
        </group>
        {[-1, 1].map((side, i) => (
          <group key={side} ref={limb(2 + i)} position={[side * s.wide * 0.55, s.hip, 0]}>
            <mesh geometry={assets.parts.leg} material={assets.material} castShadow />
          </group>
        ))}
      </group>
      <mesh ref={warn} geometry={assets.ring} visible={false}>
        <meshBasicMaterial color="#ff4a2a" transparent opacity={0.75} depthWrite={false} />
      </mesh>
      <group ref={bar} visible={false}>
        <mesh>
          <planeGeometry args={[0.96, 0.11]} />
          <meshBasicMaterial color="#1a0f0a" transparent opacity={0.75} depthWrite={false} />
        </mesh>
        <mesh ref={life} position-z={0.005}>
          <planeGeometry args={[0.9, 0.065]} />
          <meshBasicMaterial color="#ff5a36" depthWrite={false} />
        </mesh>
      </group>
    </>
  );
}

export function Foes() {
  return (
    <>
      {HAUNTS.map(([kind], i) => (
        <Creature key={i} index={i} kind={kind} />
      ))}
    </>
  );
}
