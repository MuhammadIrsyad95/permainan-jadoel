"use client";

/** Everyone and everything that moves or can be picked up. */
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { ROADS } from "@/config/guguak";
import type { CharacterLook } from "@/config/character";
import { Builder, seeded } from "@/game/environment/builder";
import { nameTexture } from "@/game/parok/thrower";
import { playFanfare, playKick, playScore } from "@/lib/audio";
import { NPCS, scored, stepOf, wanted, type NpcId } from "@/shared/kampung/missions";
import { FIELD, LAPAU, onRect, PLAZA } from "@/shared/kampung/places";
import { groundY, type Point } from "@/shared/kampung/terrain";
import { resolve } from "@/shared/kampung/world";
import { kampungView as view, useKampung } from "@/store/kampung";
import { useReaction, type Kind } from "./actors";
import { bikeGeometry, bystander, type Pose } from "./people";

export const KID_SCALE = 0.82;
/** Who may be hit: not children, not the elderly, not those who teach or lead. */
const kindOf = (height: number): Kind => (height < 1 ? "anak" : "dewasa");
const RESPECTED: NpcId[] = ["amak", "datuak", "guru", "wali"];
/** People further off than this are not drawn. */
const PEOPLE = 70;
const SKIN = ["#f1c29b", "#d99a6c", "#c68658", "#9c6440"];

const near = (x: number, z: number, range = PEOPLE) => Math.abs(x - view.x) < range && Math.abs(z - view.z) < range;
const look = (outfit: CharacterLook["outfit"], hair: CharacterLook["hair"], hat: CharacterLook["hat"], skin = 1): CharacterLook => ({ outfit, hair, hat, skin: SKIN[skin] });

const LOOKS: Record<NpcId, { look: CharacterLook; height: number; pose: Pose }> = {
  amak: { look: look("seragam", "kuncir", "polos"), height: 1.1, pose: "stand" },
  datuak: { look: look("rudi", "cepak", "destar", 3), height: 1.18, pose: "stand" },
  penjual: { look: look("kaos", "kuncir", "polos", 2), height: 1.12, pose: "stand" },
  ros: { look: look("pramuka", "poni", "polos", 0), height: 1.1, pose: "stand" },
  buyung: { look: look("kaos", "cepak", "peci", 2), height: 0.8, pose: "stand" },
  kelereng: { look: look("kaos", "poni", "topi"), height: 0.8, pose: "crouch" },
  parok: { look: look("seragam", "cepak", "peci", 3), height: 0.8, pose: "crouch" },
  ujang: { look: look("kaos", "cepak", "topi", 2), height: 1, pose: "stand" },
  guru: { look: look("pramuka", "kuncir", "polos"), height: 1.12, pose: "stand" },
  wali: { look: look("pramuka", "cepak", "peci", 2), height: 1.18, pose: "stand" },
  petani: { look: look("kaos", "kuncir", "topi", 3), height: 1.08, pose: "stand" },
  penjahit: { look: look("seragam", "poni", "polos", 0), height: 1.1, pose: "stand" },
  bola: { look: look("seragam", "cepak", "polos"), height: 0.85, pose: "stand" },
};

/** A yellow exclamation mark over whoever has something for you. */
function markGeometry() {
  const bar = new THREE.CylinderGeometry(0.11, 0.06, 0.34, 6).translate(0, 0.22, 0);
  const dot = new THREE.SphereGeometry(0.085, 6, 5).translate(0, -0.08, 0);
  const both = mergeGeometries([bar, dot]);
  bar.dispose();
  dot.dispose();
  return both;
}

function useOwned<T extends { dispose: () => void }>(make: () => T, deps: unknown[]) {
  // eslint-disable-next-line react-hooks/exhaustive-deps, react-hooks/use-memo
  const thing = useMemo(make, deps);
  useEffect(() => () => thing.dispose(), [thing]);
  return thing;
}

function Tag({ text, y }: { text: string; y: number }) {
  const texture = useOwned(() => nameTexture(text, false), [text]);
  return (
    <sprite position-y={y} scale={[1, 0.25, 1]}>
      <spriteMaterial map={texture} transparent depthWrite={false} />
    </sprite>
  );
}

function Npc({ id, material }: { id: NpcId; material: THREE.Material }) {
  const marked = useKampung((s) => wanted(s.progress, id));
  const body = useRef<THREE.Mesh>(null);
  const mark = useRef<THREE.Mesh>(null);
  const tags = useRef<THREE.Group>(null);
  const { at, name } = NPCS[id];
  const { look: style, height, pose } = LOOKS[id];
  const geometry = useOwned(() => bystander(style, pose), [style, pose]);
  const sign = useOwned(markGeometry, []);
  const yellow = useOwned(() => new THREE.MeshBasicMaterial({ color: "#ffc107" }), []);
  const flinch = useReaction(RESPECTED.includes(id) ? "lansia" : kindOf(height), () => at);
  useFrame(({ camera, clock }) => {
    // A name right in front of the lens would fill the screen.
    if (tags.current) tags.current.visible = Math.hypot(camera.position.x - at[0], camera.position.z - at[1]) > 5 && near(at[0], at[1], 22);
    if (mark.current) mark.current.position.y = 1.75 * height + 0.45 + Math.sin(clock.elapsedTime * 3) * 0.08;
    if (!body.current) return;
    // Turns to whoever comes close; breathes meanwhile.
    if (Math.hypot(view.x - at[0], view.z - at[1]) < 7) body.current.rotation.y = Math.atan2(view.x - at[0], view.z - at[1]);
    body.current.scale.y = height * KID_SCALE * (1 + Math.sin(clock.elapsedTime * 2 + at[0]) * 0.008);
  });
  return (
    <group position={[at[0], groundY(at[0], at[1]), at[1]]}>
      <group ref={flinch}>
        <mesh ref={body} geometry={geometry} material={material} scale={height * KID_SCALE} castShadow />
      </group>
      <group ref={tags}>
        <Tag text={name} y={1.75 * height} />
      </group>
      {marked && <mesh ref={mark} position-y={1.75 * height + 0.45} geometry={sign} material={yellow} />}
    </group>
  );
}

/** Where a distance along a line lands, and which way the line runs there. */
function along(line: readonly Point[], s: number) {
  for (let i = 1; i < line.length; i++) {
    const [[ax, az], [bx, bz]] = [line[i - 1], line[i]];
    const length = Math.hypot(bx - ax, bz - az);
    if (s <= length || i === line.length - 1) {
      const t = length ? Math.min(1, s / length) : 0;
      return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, ux: (bx - ax) / (length || 1), uz: (bz - az) / (length || 1) };
    }
    s -= length;
  }
  return { x: line[0][0], z: line[0][1], ux: 0, uz: 1 };
}

const lengthOf = (line: readonly Point[]) => line.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - line[i][0], p[1] - line[i][1]), 0);
/** The longer roads, each walked back and forth. */
const BEATS = ROADS.map(([width, line]) => ({ width, line: line as readonly Point[], length: lengthOf(line as readonly Point[]) }))
  .filter((r) => r.length > 90)
  .slice(0, 9);

/** A villager strolling (or pedalling) along a road and back. */
function Traveller({ beat, start, speed, style, height, material, ride }: { beat: (typeof BEATS)[number]; start: number; speed: number; style: CharacterLook; height: number; material: THREE.Material; ride?: boolean }) {
  const group = useRef<THREE.Group>(null);
  const body = useRef<THREE.Mesh>(null);
  const poses = useMemo(() => (ride ? [bystander(style, "ride")] : [bystander(style, "stepA"), bystander(style, "stand"), bystander(style, "stepB"), bystander(style, "stand")]), [style, ride]);
  useEffect(() => () => poses.forEach((g) => g.dispose()), [poses]);
  const cycle = useOwned(() => (ride ? bikeGeometry() : new THREE.BufferGeometry()), [ride]);
  const flinch = useReaction(kindOf(height), () => [group.current?.position.x ?? 1e9, group.current?.position.z ?? 1e9]);
  useFrame(({ clock }) => {
    const g = group.current;
    if (!g || !body.current) return;
    const travelled = (start + clock.elapsedTime * speed) % (beat.length * 2);
    const back = travelled > beat.length;
    const at = along(beat.line, back ? beat.length * 2 - travelled : travelled);
    const way = back ? -1 : 1;
    // Keeps to the left, as traffic here does.
    const x = at.x + at.uz * way * beat.width * 0.3;
    const z = at.z - at.ux * way * beat.width * 0.3;
    g.visible = near(x, z);
    if (!g.visible) return;
    g.position.set(x, groundY(x, z) + 0.1, z);
    g.rotation.y = Math.atan2(at.ux * way, at.uz * way);
    if (!ride) {
      const frame = Math.floor(clock.elapsedTime * speed * 3.4 + start) % 4;
      body.current.geometry = poses[frame];
      body.current.position.y = frame % 2 ? 0.03 : 0;
    }
  });
  return (
    <group ref={group}>
      <group ref={flinch}>
        <mesh ref={body} geometry={poses[0]} material={material} scale={height * KID_SCALE} castShadow />
        {ride && <mesh geometry={cycle} material={material} />}
      </group>
    </group>
  );
}

/** Folk sitting about and chatting: [x, z, turn, pose, look, height]. */
function idlers() {
  const list: [number, number, number, Pose, CharacterLook, number][] = [];
  const bench = (lx: number, lz: number, turn: number, pose: Pose, style: CharacterLook, height: number) => {
    const [x, z] = onRect(LAPAU, lx, LAPAU[3] / 2 + lz);
    list.push([x, z, LAPAU[4] + turn, pose, style, height]);
  };
  bench(-1.7, 1.1, 0, "sit", look("rudi", "cepak", "peci", 3), 1.12);
  bench(1.6, 1.1, -0.4, "sit", look("pramuka", "cepak", "topi", 2), 1.1);
  bench(2.6, 2.4, -2.3, "stand", look("kaos", "cepak", "peci"), 1.12);
  for (const [x, z, turn] of [[PLAZA.x - 12, PLAZA.z + 8, 1], [PLAZA.x - 10.8, PLAZA.z + 8.6, -2.1], [-9, -52, 3.14], [30, -398, -1.2], [31.2, -397, 2.2]]) {
    const i = list.length;
    list.push([...resolve(x, z, 0.5), turn, "stand", look(i % 2 ? "kaos" : "pramuka", i % 3 ? "cepak" : "kuncir", i % 2 ? "peci" : "polos", i % 4), 1.08]);
  }
  return list;
}

function Idler({ spot: [x, z, turn, pose, style, height], material }: { spot: ReturnType<typeof idlers>[number]; material: THREE.Material }) {
  const geometry = useOwned(() => bystander(style, pose), [style, pose]);
  const mesh = useRef<THREE.Mesh>(null);
  const flinch = useReaction(kindOf(height), () => [x, z]);
  useFrame(() => {
    if (mesh.current) mesh.current.visible = near(x, z);
  });
  return (
    <group position={[x, groundY(x, z), z]}>
      <group ref={flinch}>
        <mesh ref={mesh} geometry={geometry} material={material} rotation-y={turn} scale={height * KID_SCALE} />
      </group>
    </group>
  );
}

/** The ball on the school field, and two kids after it. */
function Football({ material }: { material: THREE.Material }) {
  const home: Point = [FIELD.x, FIELD.z + 6];
  const ball = useRef({ x: home[0], z: home[1], vx: 0, vz: 0 });
  const mesh = useRef<THREE.Mesh>(null);
  const kids = useRef<(THREE.Group | null)[]>([]);
  const last = useRef<Point>([view.x, view.z]);
  const geometry = useOwned(() => {
    const b = new Builder();
    b.blob(0.26, "#f5f2e8", {}, 1);
    for (const [x, y, z] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) b.blob(0.09, "#222222", { p: [x * 0.21, y * 0.21, z * 0.21] });
    return b.build();
  }, []);
  const stepA = useOwned(() => bystander(look("seragam", "poni", "polos", 2), "stepA"), []);
  const stepB = useOwned(() => bystander(look("kaos", "cepak", "polos", 3), "stepB"), []);
  useFrame(({ clock }, raw) => {
    const delta = Math.min(raw, 0.05);
    const b = ball.current;
    const [px, pz] = last.current;
    const ran = Math.hypot(view.x - px, view.z - pz) / Math.max(delta, 0.001);
    const [mx, mz] = ran > 0.5 ? [(view.x - px) / (ran * delta), (view.z - pz) / (ran * delta)] : [0, 0];
    last.current = [view.x, view.z];
    if (!near(FIELD.x, FIELD.z, 90)) return;
    const gap = Math.hypot(b.x - view.x, b.z - view.z);
    // A real kick sends it flying.
    if (view.kicked && gap < 1.8) {
      const [fx, fz] = [Math.sin(view.heading), Math.cos(view.heading)];
      [b.vx, b.vz] = [fx * 15, fz * 15];
      playKick();
    }
    view.kicked = false;
    if (gap < 1.1) {
      const push = Math.min(10, ran) * 1.15 + 1.5;
      // Mostly the way the player is running, so it can be dribbled.
      const [ox, oz] = gap > 0.05 ? [(b.x - view.x) / gap, (b.z - view.z) / gap] : [0, 1];
      const [sx, sz] = [ox + mx * 2, oz + mz * 2];
      const len = Math.hypot(sx, sz) || 1;
      if (Math.hypot(b.vx, b.vz) < push * 0.6) playKick();
      [b.vx, b.vz] = [(sx / len) * push, (sz / len) * push];
    }
    b.x += b.vx * delta;
    b.z += b.vz * delta;
    const slow = Math.exp(-1.1 * delta);
    b.vx *= slow;
    b.vz *= slow;
    // Off the sides it comes back; through a goal mouth it counts.
    if (Math.abs(b.x - FIELD.x) > FIELD.w / 2) {
      b.x = FIELD.x + Math.sign(b.x - FIELD.x) * (FIELD.w / 2);
      b.vx *= -0.6;
    }
    if (Math.abs(b.z - FIELD.z) > FIELD.d / 2) {
      if (Math.abs(b.x - FIELD.x) < 4) {
        Object.assign(b, { x: home[0], z: home[1], vx: 0, vz: 0 });
        const change = scored(useKampung.getState().progress);
        useKampung.getState().apply(change);
        if (change.note === "GOL!") playScore();
        else playFanfare();
      } else {
        b.z = FIELD.z + Math.sign(b.z - FIELD.z) * (FIELD.d / 2);
        b.vz *= -0.6;
      }
    }
    mesh.current?.position.set(b.x, groundY(b.x, b.z) + 0.34, b.z);
    if (mesh.current) mesh.current.rotation.set(b.z * 3, 0, -b.x * 3);
    kids.current.forEach((kid, i) => {
      if (!kid) return;
      // Each hangs back on a side of the ball, jogging to keep up.
      const want: Point = [b.x + (i ? 4.5 : -5), b.z + (i ? -3 : 3.5)];
      const dx = want[0] - kid.position.x;
      const dz = want[1] - kid.position.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.3) {
        const step = Math.min(d, 2.6 * delta);
        kid.position.x += (dx / d) * step;
        kid.position.z += (dz / d) * step;
      }
      kid.position.y = groundY(kid.position.x, kid.position.z) + (d > 0.3 ? Math.abs(Math.sin(clock.elapsedTime * 9 + i)) * 0.07 : 0);
      kid.rotation.y = Math.atan2(b.x - kid.position.x, b.z - kid.position.z);
    });
  });
  return (
    <group>
      <mesh ref={mesh} geometry={geometry} material={material} position={[home[0], groundY(...home) + 0.34, home[1]]} castShadow />
      {[stepA, stepB].map((g, i) => (
        <group key={i} position={[home[0] + (i ? 5 : -6), 0, home[1] + (i ? -4 : 3)]} ref={(node) => void (kids.current[i] = node)}>
          <mesh geometry={g} material={material} scale={0.68} />
        </group>
      ))}
    </group>
  );
}

/** Chickens pecking about, cats dozing, birds wheeling overhead. */
function Animals({ material }: { material: THREE.Material }) {
  const flocks = useMemo(() => {
    const r = seeded(61);
    const homes: Point[] = [[-22, -48], [26, -44], [20, 30], [-60, -120], [LAPAU[0] + 8, LAPAU[1] + 6], [352, 236], [FIELD.x - 30, FIELD.z + 20], [215, -640]];
    return homes.flatMap(([hx, hz]) => Array.from({ length: 4 }, () => ({ home: resolve(hx + r() * 4 - 2, hz + r() * 4 - 2, 0.6), phase: r() * 20 })));
  }, []);
  const chicken = useOwned(() => {
    const b = new Builder();
    b.blob(0.2, "#ffffff", { p: [0, 0.3, 0], s: [0.85, 0.85, 1.15] }, 1);
    b.blob(0.1, "#ffffff", { p: [0, 0.52, 0.2] });
    b.cone(0.035, 0.1, "#f2a22c", { p: [0, 0.5, 0.33], r: [Math.PI / 2, 0, 0] }, 4);
    b.box([0.03, 0.08, 0.09], "#d32f2f", { p: [0, 0.63, 0.2] });
    b.cone(0.11, 0.3, "#ffffff", { p: [0, 0.42, -0.24], r: [-0.9, 0, 0] }, 4);
    for (const x of [-0.07, 0.07]) b.box([0.03, 0.18, 0.03], "#e0a526", { p: [x, 0.09, 0] });
    return b.build();
  }, []);
  const bird = useOwned(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([-0.7, 0.18, -0.1, 0, 0, 0.15, 0, 0, -0.1, 0, 0, 0.15, 0.7, 0.18, -0.1, 0, 0, -0.1], 3));
    return g;
  }, []);
  const dark = useOwned(() => new THREE.MeshBasicMaterial({ color: "#4b3b45", side: THREE.DoubleSide }), []);
  const cat = useOwned(() => {
    const b = new Builder();
    b.blob(0.2, "#e8a25a", { p: [0, 0.2, 0], s: [0.8, 0.95, 1.1] }, 1);
    b.blob(0.13, "#e8a25a", { p: [0, 0.45, 0.14] });
    for (const x of [-0.07, 0.07]) b.cone(0.045, 0.1, "#c9813c", { p: [x, 0.59, 0.14] }, 4);
    b.cylinder(0.03, 0.04, 0.4, "#c9813c", { p: [0.1, 0.1, -0.25], r: [1.3, 0, 0.3] }, 5);
    return b.build();
  }, []);
  const hens = useRef<THREE.InstancedMesh>(null);
  const birds = useRef<THREE.InstancedMesh>(null);
  const dummy = useRef(new THREE.Object3D());
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const o = dummy.current;
    const mesh = hens.current;
    if (mesh) {
      flocks.forEach(({ home, phase }, i) => {
        const p = t * 0.25 + phase;
        const x = home[0] + Math.sin(p) * 1.3 + Math.sin(p * 2.3) * 0.5;
        const z = home[1] + Math.cos(p * 0.8) * 1.3;
        // Chickens scatter from a running child.
        const d = Math.hypot(x - view.x, z - view.z);
        const flee = d < 2.2 ? (2.2 - d) / Math.max(0.2, d) : 0;
        const [fx, fz] = [x + (x - view.x) * flee, z + (z - view.z) * flee];
        o.position.set(fx, groundY(fx, fz) + (flee ? Math.abs(Math.sin(t * 16)) * 0.2 : 0), fz);
        o.rotation.set(Math.max(0, Math.sin(t * 5 + phase * 7)) * (flee ? 0 : 0.5), Math.atan2(Math.cos(p), -Math.sin(p * 0.8)), 0);
        o.scale.setScalar(near(fx, fz, 55) ? 1 : 0);
        o.updateMatrix();
        mesh.setMatrixAt(i, o.matrix);
        mesh.setColorAt(i, COLORS[i % COLORS.length]);
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    const sky = birds.current;
    if (sky) {
      for (let i = 0; i < 14; i++) {
        const a = t * (0.09 + (i % 3) * 0.01) + i * 0.33;
        const radius = 42 + (i % 4) * 7;
        o.position.set(view.x + Math.sin(a) * radius, groundY(view.x, view.z) + 24 + (i % 5) * 1.6, view.z + Math.cos(a) * radius);
        o.rotation.set(0, a + Math.PI / 2, 0);
        o.scale.set(1, Math.sin(t * 7 + i * 1.7) * 2.2, 1);
        o.updateMatrix();
        sky.setMatrixAt(i, o.matrix);
      }
      sky.instanceMatrix.needsUpdate = true;
    }
  });
  const cats: Point[] = [resolve(LAPAU[0] - 6, LAPAU[1] + 4, 0.5), resolve(-20, -46, 0.5), resolve(12, 2, 0.5)];
  return (
    <group>
      <instancedMesh ref={hens} args={[chicken, material, flocks.length]} frustumCulled={false} />
      <instancedMesh ref={birds} args={[bird, dark, 14]} frustumCulled={false} />
      {cats.map(([x, z], i) => (
        <mesh key={i} geometry={cat} material={material} position={[x, groundY(x, z), z]} rotation-y={i * 2.1} />
      ))}
    </group>
  );
}
const COLORS = ["#f5f0e6", "#c8702c", "#8a4a2c", "#e8c690"].map((c) => new THREE.Color(c));

/** A soft column of light that says "here". */
export function Beacon({ at, color }: { at: Point; color: string }) {
  const ref = useRef<THREE.Group>(null);
  const column = useOwned(() => new THREE.CylinderGeometry(0.5, 0.5, 14, 10, 1, true).translate(0, 7, 0), []);
  const ring = useOwned(() => new THREE.RingGeometry(0.7, 1, 20).rotateX(-Math.PI / 2), []);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    ref.current.children[1].scale.setScalar(1 + Math.sin(clock.elapsedTime * 4) * 0.15);
    // Out of the way once you are standing in it.
    ref.current.children[0].visible = Math.hypot(view.x - at[0], view.z - at[1]) > 6;
  });
  return (
    <group ref={ref} position={[at[0], groundY(at[0], at[1]), at[1]]}>
      <mesh geometry={column}>
        <meshBasicMaterial color={color} transparent opacity={0.22} depthWrite={false} side={THREE.DoubleSide} fog={false} />
      </mesh>
      <mesh geometry={ring} position-y={0.25}>
        <meshBasicMaterial color={color} transparent opacity={0.85} depthWrite={false} />
      </mesh>
    </group>
  );
}

function itemGeometry(what: "layang" | "kelapa" | "buku" | "ayam" | "umbul") {
  const b = new Builder();
  if (what === "layang") {
    b.cone(0.45, 0.6, "#e53935", { p: [0, 0.3, 0], s: [1, 1, 0.12] }, 4);
    b.cone(0.45, 0.6, "#fbc02d", { p: [0, -0.3, 0], r: [Math.PI, 0, 0], s: [1, 1, 0.12] }, 4);
  } else if (what === "kelapa") {
    b.blob(0.28, "#7d8f2c", {}, 1);
    b.blob(0.2, "#94a03a", { p: [0.3, -0.06, 0.12] }, 1);
  } else if (what === "buku") {
    b.box([0.5, 0.12, 0.38], "#1e63b5");
    b.box([0.46, 0.08, 0.36], "#f5f2e8", { p: [0.03, 0, 0] });
  } else if (what === "ayam") {
    b.blob(0.3, "#b8561f", {}, 1);
    b.blob(0.15, "#b8561f", { p: [0, 0.34, 0.26] });
    b.box([0.05, 0.13, 0.14], "#d32f2f", { p: [0, 0.52, 0.26] });
    b.cone(0.2, 0.5, "#1f3b2a", { p: [0, 0.2, -0.36], r: [-0.9, 0, 0] }, 5);
  } else {
    b.cylinder(0.035, 0.035, 1.5, "#c9a86a", {}, 5);
    b.box([0.03, 0.75, 0.42], "#e53935", { p: [0, 0.3, 0.23] });
    b.box([0.035, 0.2, 0.42], "#fbc02d", { p: [0, 0.3, 0.23] });
  }
  return b.build();
}

/** The things still to pick up for the current errand. */
function Items({ material }: { material: THREE.Material }) {
  const progress = useKampung((s) => s.progress);
  const step = stepOf(progress);
  const what = step?.kind === "collect" ? step.what : "umbul";
  const geometry = useOwned(() => itemGeometry(what), [what]);
  const group = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    group.current?.children.forEach((child, i) => {
      const item = child.children[0];
      item.rotation.y = clock.elapsedTime * 1.6 + i;
      item.position.y = 0.9 + Math.sin(clock.elapsedTime * 3 + i) * 0.15;
    });
  });
  if (step?.kind !== "collect") return null;
  return (
    <group ref={group}>
      {step.items.map((at, i) =>
        progress.active!.got.includes(i) ? null : (
          <group key={`${what}${i}`} position={[at[0], groundY(at[0], at[1]), at[1]]}>
            <mesh geometry={geometry} material={material} />
            <group position={[-at[0], -groundY(at[0], at[1]), -at[1]]}>
              <Beacon at={at} color="#ffd54f" />
            </group>
          </group>
        ),
      )}
    </group>
  );
}

export function Life({ material }: { material: THREE.Material }) {
  const [people, setPeople] = useState<NpcId[]>([]);
  const seen = useRef("");
  const wait = useRef(1);
  const spots = useMemo(() => idlers(), []);
  useFrame((_, delta) => {
    wait.current += delta;
    if (wait.current < 0.4) return;
    wait.current = 0;
    const around = (Object.keys(NPCS) as NpcId[]).filter((id) => near(NPCS[id].at[0], NPCS[id].at[1]));
    if (around.join() !== seen.current) {
      seen.current = around.join();
      setPeople(around);
    }
  });
  const styles = useMemo(
    () => [look("seragam", "cepak", "polos", 0), look("kaos", "kuncir", "polos", 1), look("pramuka", "cepak", "peci", 2), look("rudi", "cepak", "peci", 3), look("kaos", "poni", "topi", 2)],
    [],
  );
  return (
    <group>
      {people.map((id) => (
        <Npc key={id} id={id} material={material} />
      ))}
      {spots.map((spot, i) => (
        <Idler key={i} spot={spot} material={material} />
      ))}
      {BEATS.map((beat, i) => (
        <Traveller key={i} beat={beat} start={(beat.length * (i * 0.37 + 0.2)) % beat.length} speed={1 + (i % 3) * 0.2} style={styles[i % styles.length]} height={i % 3 ? 1.1 : 0.82} material={material} />
      ))}
      {BEATS.slice(0, 2).map((beat, i) => (
        <Traveller key={`ride${i}`} beat={beat} start={beat.length * (0.75 - i * 0.4)} speed={4 + i} style={styles[2 + i]} height={1.05} material={material} ride />
      ))}
      <Football material={material} />
      <Animals material={material} />
      <Items material={material} />
    </group>
  );
}
