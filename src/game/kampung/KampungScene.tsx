"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { CLIFF } from "@/config/guguak";
import { DEFAULT_LOOK, type CharacterLook } from "@/config/character";
import { controls } from "@/game/controls/controlState";
import { SignBoard } from "@/game/environment/Village";
import * as sound from "@/lib/audio";
import { CHASE_FROM, DOG_HOME, NPCS, SAFE, SPAWN, stepOf, tick, WARES, type NpcId } from "@/shared/kampung/missions";
import { BENCH, LAPAU } from "@/shared/kampung/places";
import { route } from "@/shared/kampung/route";
import { deckY, groundY, nearestOn } from "@/shared/kampung/terrain";
import { blocksView, inSawah, move, onRoad, PONDS, resolve, underCanopy, walkable, zoneOf, type Zone } from "@/shared/kampung/world";
import { kampungView as view, useKampung, type Near } from "@/store/kampung";
import { useQualityLevel, useSettings } from "@/store/settings";
import { landmarks } from "./landmarks";
import { KINDS, layout, type Kind } from "./layout";
import { Beacon, KID_SCALE, Life } from "./life";
import { dogGeometry, scenery, unitPieces } from "./models";
import { bikeGeometry, walkerParts, type WalkerParts } from "./people";
import { fill, pool } from "./pool";

const WALK = 3.2;
const RUN = 6.8;
const RIDE = 9.5;
const DOG_SPEED = 5;
/** Faster against a bicycle, or there is no chase. */
const DOG_SPRINT = 7.6;
/** Warm evening haze, to go with the sky. */
const HAZE = new THREE.Color("#efc9a4");
/** The low western sun, as seen from the player. */
const SUN = new THREE.Vector3(-30, 24, 12);
/** Back here if the dog catches up. */
const CHECKPOINT = onRoad(70, 58);
/** Roofs are seen from below as well; everything else is closed. */
const TWO_SIDED: Kind[] = ["roof", "roofOld", "gable", "house"];
const SHADOWED: Kind[] = ["wall", "plank", "roof", "roofOld", "gable", "porch", "terrace", "stilt", "fence", "tree", "fruit", "palm", "banana", "bamboo", "pole"];
/** Small fittings, drawn only up close. */
const FITTINGS: Kind[] = ["door", "window", "shutter", "fence"];
const TRIMMINGS: Kind[] = ["gutter", "pipe", "rice", "grass", "bush"];

type Mode = "idle" | "move" | "ride" | "sit" | "air";
type Motion = { current: { mode: Mode; speed: number } };

/** The player: limbs that swing when walking, pump when running, and fold up to ride or sit. */
function Walker({ parts, material, motion }: { parts: WalkerParts; material: THREE.Material; motion: Motion }) {
  const hips = useRef<THREE.Group>(null);
  const torso = useRef<THREE.Group>(null);
  // Thighs 0-1, shins 2-3, arms 4-5.
  const limbs = useRef<(THREE.Group | null)[]>([]);
  const limb = (i: number) => (group: THREE.Group | null) => {
    limbs.current[i] = group;
  };
  const phase = useRef(0);
  useFrame((_, delta) => {
    const { mode, speed } = motion.current;
    const ride = mode === "ride";
    const sit = mode === "sit";
    const air = mode === "air";
    const moving = mode === "move";
    const run = moving && speed > 4.6;
    const was = Math.sin(phase.current);
    // Cadence follows the ground covered, so the feet do not slide.
    phase.current += delta * (ride ? speed * 0.8 : moving ? speed * (run ? 1.75 : 2.7) : 0);
    const stride = moving ? Math.sin(phase.current) : 0;
    if (moving && Math.sign(stride) !== Math.sign(was)) sound.playStep(run ? 1 : 0.6);
    const bend = (group: THREE.Group | null, x: number, z = 0) => {
      if (!group) return;
      group.rotation.x = THREE.MathUtils.damp(group.rotation.x, x, 16, delta);
      group.rotation.z = THREE.MathUtils.damp(group.rotation.z, z, 16, delta);
    };
    const hip = ride ? 0.98 : sit ? 0.66 : 0.56 + Math.abs(stride) * (run ? 0.11 : 0.045);
    if (hips.current) hips.current.position.y = THREE.MathUtils.damp(hips.current.position.y, hip, 14, delta);
    bend(torso.current, ride ? 0.4 : run ? 0.34 : moving ? 0.08 : air ? 0.15 : 0);
    for (const i of [0, 1]) {
      const side = i === 0 ? -1 : 1;
      const turn = Math.sin(phase.current + i * Math.PI);
      const thigh = ride ? -1.05 + turn * 0.3 : sit ? -1.55 : air ? -0.7 - i * 0.3 : stride * side * (run ? 1.15 : 0.65);
      const knee = ride ? 1 - turn * 0.25 : sit ? 1.55 : air ? 1.2 : Math.max(0, -stride * side) * (run ? 1.9 : 0.8) + (run ? 0.25 : 0);
      const arm = ride ? -1.25 : sit ? -0.5 : air ? -2.2 : -stride * side * (run ? 1.45 : 0.75) - (run ? 0.35 : 0);
      bend(limbs.current[i], thigh);
      bend(limbs.current[2 + i], knee);
      bend(limbs.current[4 + i], arm, side * (ride ? 0.06 : air ? 0.5 : 0.18));
    }
  });
  return (
    <group ref={hips} position-y={0.56}>
      <group ref={torso}>
        <mesh renderOrder={2} geometry={parts.trunk} material={material} castShadow />
        {[0, 1].map((i) => (
          <group key={i} ref={limb(4 + i)} position={[i === 0 ? -0.245 : 0.245, 0.43, 0]}>
            <mesh renderOrder={2} geometry={parts.arm} material={material} castShadow />
          </group>
        ))}
      </group>
      {[0, 1].map((i) => (
        <group key={i} ref={limb(i)} position={[i === 0 ? -0.11 : 0.11, -0.02, 0]}>
          <mesh renderOrder={2} geometry={parts.thigh} material={material} castShadow />
          <group ref={limb(2 + i)} position-y={-0.26}>
            <mesh renderOrder={2} geometry={parts.shin} material={material} castShadow />
          </group>
        </group>
      ))}
    </group>
  );
}

/** Warm sky light and a low sun whose shadows follow the player. */
function Evening({ shadows, size }: { shadows: boolean; size: number }) {
  const sun = useRef<THREE.DirectionalLight>(null);
  useFrame(() => {
    const light = sun.current;
    if (!light) return;
    const y = groundY(view.x, view.z);
    light.position.set(view.x + SUN.x, y + SUN.y, view.z + SUN.z);
    light.target.position.set(view.x, y, view.z);
    light.target.updateMatrixWorld();
  });
  return (
    <>
      <hemisphereLight args={["#fff2e4", "#b0a47c", 2.25]} />
      <directionalLight
        ref={sun}
        key={`${shadows}${size}`}
        intensity={2.35}
        color="#ffc88a"
        shadow-radius={4}
        castShadow={shadows}
        shadow-mapSize={[size, size]}
        shadow-camera-left={-34}
        shadow-camera-right={34}
        shadow-camera-top={34}
        shadow-camera-bottom={-34}
        shadow-camera-near={1}
        shadow-camera-far={110}
        shadow-bias={-0.0006}
        shadow-normalBias={0.05}
      />
    </>
  );
}

function SafeRing() {
  const chasing = useKampung((s) => Boolean(s.progress.active?.chasing));
  const geometry = useMemo(() => {
    const ring = new THREE.RingGeometry(SAFE.radius - 0.4, SAFE.radius, 48).rotateX(-Math.PI / 2).translate(SAFE.at[0], 0, SAFE.at[1]);
    const at = ring.attributes.position;
    for (let i = 0; i < at.count; i++) at.setY(i, groundY(at.getX(i), at.getZ(i)) + 0.18);
    return ring;
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  if (!chasing) return null;
  return (
    <mesh geometry={geometry}>
      <meshBasicMaterial color="#ffd54f" transparent opacity={0.75} depthWrite={false} />
    </mesh>
  );
}

/** The column of light over the place chosen on the map. */
function Waypoint() {
  const at = useKampung((s) => s.waypoint);
  return at ? <Beacon key={at.join()} at={at} color="#4fc3f7" /> : null;
}

/** 0..1, fading to nothing at `range` metres. */
const hear = (x: number, z: number, range: number) => Math.max(0, 1 - Math.hypot(view.x - x, view.z - z) / range);

/** Every so often each sound has its turn, as loud as its source is close. */
const AMBIENCE: { every: [number, number]; play: (dusk: number) => void }[] = [
  { every: [0.6, 2.4], play: () => sound.playChirp() },
  { every: [14, 30], play: () => sound.playRooster(0.4 + Math.random() * 0.6) },
  { every: [2, 6], play: () => sound.playCluck(Math.max(hear(-12, -48, 45), hear(LAPAU[0], LAPAU[1], 40), hear(20, 30, 40))) },
  { every: [0.7, 1.6], play: () => sound.playCricket(0.5 + 0.5 * hear(420, 220, 200)) },
  { every: [4, 9], play: () => sound.playWind(0.6 + 0.4 * Math.max(hear(235, 96, 130), hear(-150, 0, 120))) },
  { every: [1, 1.8], play: () => sound.playWater(Math.max(deckY(view.x, view.z) !== null ? 0.8 : 0, ...PONDS.map((p) => hear(p.x, p.z, 30)))) },
  { every: [3, 7], play: () => sound.playKids(Math.max(hear(12, -448, 70), hear(NPCS.kelereng.at[0], NPCS.kelereng.at[1], 30), hear(NPCS.parok.at[0], NPCS.parok.at[1], 30))) },
  { every: [2, 5], play: () => sound.playChatter(Math.max(hear(LAPAU[0], LAPAU[1], 30), hear(-10, -52, 25))) },
];

export default function KampungScene() {
  const own = useSettings((s) => s.look) ?? DEFAULT_LOOK;
  const worn = useKampung((s) => s.progress.worn);
  const quality = useQualityLevel();
  const shadows = quality !== "low";
  const style = useMemo<CharacterLook>(() => {
    const ware = (id?: string) => WARES.find((w) => w.id === id)?.id;
    return { ...own, outfit: (ware(worn.outfit) as CharacterLook["outfit"]) ?? own.outfit, hat: (ware(worn.hat) as CharacterLook["hat"]) ?? own.hat };
  }, [own, worn]);

  const assets = useMemo(() => {
    const unit = unitPieces();
    return {
      ...unit,
      marks: landmarks(),
      view: scenery(),
      dog: dogGeometry(),
      bike: bikeGeometry(),
      horizonMaterial: new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide }),
      patch: new THREE.CircleGeometry(0.34, 10).rotateX(-Math.PI / 2),
      // Shows the player's outline through whatever hides them.
      ghost: new THREE.CapsuleGeometry(0.2, 0.75, 3, 8).translate(0, 0.76, 0),
      ghostMaterial: new THREE.MeshBasicMaterial({ color: "#ffe2a0", depthFunc: THREE.GreaterDepth, depthWrite: false, fog: false }),
      patchMaterial: new THREE.MeshBasicMaterial({ color: "#000000", transparent: true, opacity: 0.25, depthWrite: false }),
    };
  }, []);
  const world = useMemo(() => layout(), []);
  const pools = useMemo(() => {
    const total = (kind: Kind) => world.reduce((sum, c) => sum + c.packed[kind].count, 0);
    return Object.fromEntries(
      KINDS.map((kind) => {
        const mesh = pool(assets[kind], TWO_SIDED.includes(kind) ? assets.roofMaterial : assets.material, total(kind));
        mesh.castShadow = SHADOWED.includes(kind);
        mesh.receiveShadow = kind === "wall" || kind === "plank" || kind === "porch" || kind === "terrace";
        return [kind, mesh];
      }),
    ) as Record<Kind, THREE.InstancedMesh>;
  }, [assets, world]);
  const parts = useMemo(() => walkerParts(style), [style]);
  useEffect(() => () => Object.values(parts).forEach((g) => g.dispose()), [parts]);
  const [ready, setReady] = useState(false);

  const player = useRef<THREE.Group>(null);
  const shade = useRef<THREE.Mesh>(null);
  const bike = useRef<THREE.Mesh>(null);
  const dog = useRef<THREE.Mesh>(null);
  const horizon = useRef<THREE.Mesh>(null);
  const motion = useRef<{ mode: Mode; speed: number }>({ mode: "idle", speed: 0 });
  const heading = useRef(0);
  const height = useRef({ y: 0, vy: 0 });
  const speed = useRef(0);
  const keys = useRef(new Set<string>());
  const trail = useRef<[number, number][]>([]);
  const timers = useRef({ zones: 1, save: 0, bark: 0, path: 0 });
  const sounds = useRef(AMBIENCE.map((a, i) => i * 0.7 + a.every[0]));
  const eye = useRef(new THREE.Vector3());
  const distance = useRef(7);
  const zones = useRef<Record<string, Zone>>({});
  const shown = useRef("");
  const frustum = useRef(new THREE.Frustum());
  const clip = useRef(new THREE.Matrix4());

  useEffect(
    () => () => {
      const a = assets;
      KINDS.forEach((kind) => a[kind].dispose());
      [a.material, a.roofMaterial, a.dog, a.bike, a.horizonMaterial, a.patch, a.patchMaterial, a.ghost, a.ghostMaterial, ...a.view.land, a.view.fixtures, a.view.horizon].forEach((x) => x.dispose());
      a.marks.meshes.forEach((m) => m.geometry.dispose());
    },
    [assets],
  );
  useEffect(() => () => Object.values(pools).forEach((m) => m.dispose()), [pools]);
  // Quality changes what goes into the squares.
  useEffect(() => {
    shown.current = "";
  }, [quality, pools]);

  useEffect(() => {
    let live = true;
    void Promise.resolve(useKampung.persist.rehydrate()).then(() => {
      if (!live) return;
      const { position, bike: parked } = useKampung.getState();
      // A spot saved before the land changed may now be in a wall or on a cliff.
      const at = resolve(position[0], position[1], 0.35);
      [view.x, view.z] = walkable(at[0], at[1]) ? at : SPAWN;
      view.bike = [parked[0], parked[1]];
      view.riding = false;
      view.mount = false;
      view.sitting = false;
      view.run = false;
      view.dog = [DOG_HOME[0], DOG_HOME[1]];
      // A first arrival faces the mosque.
      if (Math.hypot(view.x - SPAWN[0], view.z - SPAWN[1]) < 3) view.yaw = -0.35;
      heading.current = view.yaw;
      setReady(true);
    });
    const down = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const store = useKampung.getState();
      if (e.code === "Escape") {
        if (store.dialog) useKampung.setState({ dialog: null });
        else store.open(store.panel ? null : "pause");
        return;
      }
      if (e.code === "KeyM" && !e.repeat) store.open(store.panel === "map" ? null : "map");
      if (store.panel) return;
      if (e.code === "Space" || e.code.startsWith("Arrow")) e.preventDefault();
      if (e.code === "Space" && !e.repeat) view.jump = true;
      if (e.code === "KeyF" && !e.repeat) view.mount = true;
      if (e.code === "KeyE" && !e.repeat) store.interact();
      keys.current.add(e.code);
    };
    const held = keys.current;
    const up = (e: KeyboardEvent) => held.delete(e.code);
    const blur = () => held.clear();
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      live = false;
      held.clear();
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
      if (view.riding) view.bike = [view.x, view.z];
      view.riding = false;
      useKampung.getState().savePosition([view.x, view.z], view.bike);
      useKampung.setState({ dialog: null, near: null, note: null, panel: null });
    };
  }, []);

  // The village is far bigger than the other games' grounds.
  const get = useThree((s) => s.get);
  useEffect(() => {
    const { scene, camera } = get();
    const fog = scene.fog as THREE.Fog | null;
    const lens = camera as THREE.PerspectiveCamera;
    const before = { near: fog?.near ?? 34, far: fog?.far ?? 88, clip: lens.far };
    if (fog) Object.assign(fog, { near: 70, far: 430 });
    Object.assign(lens, { far: 1300 });
    lens.updateProjectionMatrix();
    return () => {
      if (fog) Object.assign(fog, { near: before.near, far: before.far });
      Object.assign(lens, { far: before.clip });
      lens.updateProjectionMatrix();
    };
  }, [get]);

  useFrame((state, raw) => {
    if (!ready) return;
    const delta = Math.min(raw, 0.05);
    const store = useKampung.getState();
    const held = keys.current;
    const has = (...codes: string[]) => (codes.some((c) => held.has(c)) ? 1 : 0);
    const busy = Boolean(store.dialog || store.panel);

    // Walking, relative to where the camera looks.
    let side = controls.joystick.x + has("KeyD", "ArrowRight") - has("KeyA", "ArrowLeft");
    let ahead = controls.joystick.y + has("KeyW", "ArrowUp") - has("KeyS", "ArrowDown");
    let push = Math.hypot(side, ahead);
    if (push > 1) [side, ahead, push] = [side / push, ahead / push, 1];
    if (busy) push = 0;
    view.yaw += (has("KeyQ") - has("KeyR")) * 1.8 * delta;
    if (view.dragged) {
      view.dragged = false;
      view.draggedAt = state.clock.elapsedTime;
    }
    // On and off the bicycle.
    if (view.mount) {
      view.mount = false;
      if (view.riding) {
        view.riding = false;
        view.bike = [view.x, view.z];
        [view.x, view.z] = move([view.x, view.z], [view.x + Math.cos(heading.current) * 0.9, view.z - Math.sin(heading.current) * 0.9], 0.35);
      } else if (!busy && Math.hypot(view.x - view.bike[0], view.z - view.bike[1]) < 2.6) {
        view.riding = true;
        view.sitting = false;
        [view.x, view.z] = view.bike;
        speed.current = 0;
        sound.playBell();
      }
    }

    const moving = push > 0.15;
    // Getting up is just walking off.
    if (view.sitting && (moving || view.jump)) view.sitting = false;
    const h = height.current;
    if (view.jump && h.y === 0 && !busy && !view.riding) h.vy = 5.2;
    view.jump = false;
    h.vy -= 14 * delta;
    h.y = Math.max(0, h.y + h.vy * delta);
    if (h.y === 0) h.vy = 0;

    const running = view.run || Boolean(has("ShiftLeft", "ShiftRight")) || Math.hypot(controls.joystick.x, controls.joystick.y) > 0.97;
    // Mud in the rice fields slows the feet, unless jumping over it.
    const mud = h.y === 0 && inSawah(view.x, view.z) ? (view.riding ? 0.45 : 0.65) : 1;
    // Pulling back on a bicycle brakes it rather than turning it round.
    const braking = view.riding && ahead < -0.3 && Math.abs(side) < 0.6;
    let goal = heading.current;
    if (moving && !braking) {
      const [fx, fz] = [Math.sin(view.yaw), Math.cos(view.yaw)];
      goal = Math.atan2(fx * ahead - fz * side, fz * ahead + fx * side);
      // A bicycle turns in an arc; feet turn quickly.
      heading.current += Math.atan2(Math.sin(goal - heading.current), Math.cos(goal - heading.current)) * (1 - Math.exp(-(view.riding ? 4 : 12) * delta));
      // The camera drifts round behind when going forwards.
      if (ahead > 0.3 && state.clock.elapsedTime - view.draggedAt > 1.5) {
        view.yaw += Math.atan2(Math.sin(goal - view.yaw), Math.cos(goal - view.yaw)) * delta * (view.riding ? 1.5 : 0.8);
      }
    }
    const top = view.riding ? RIDE : running ? RUN : WALK;
    const wish = moving && !braking ? top * push * mud : 0;
    // Gathering speed and losing it both take a moment.
    const rate = view.riding ? (braking ? 4.5 : wish > speed.current ? 1.6 : 0.9) : wish > speed.current ? 7 : 11;
    speed.current = THREE.MathUtils.damp(speed.current, wish, rate, delta);
    if (speed.current > 0.05) {
      const way = heading.current;
      const from = [view.x, view.z] as const;
      [view.x, view.z] = move(from, [view.x + Math.sin(way) * speed.current * delta, view.z + Math.cos(way) * speed.current * delta], view.riding ? 0.5 : 0.35);
      // Running into something takes the speed off.
      if (Math.hypot(view.x - from[0], view.z - from[1]) < speed.current * delta * 0.3) speed.current *= 0.6;
    }
    if (view.riding) view.bike = [view.x, view.z];

    const floor = groundY(view.x, view.z);
    motion.current.mode = view.riding ? "ride" : view.sitting ? "sit" : h.y > 0.05 ? "air" : speed.current > 0.3 ? "move" : "idle";
    motion.current.speed = speed.current;
    if (view.sitting) {
      player.current?.position.set(BENCH[0], groundY(BENCH[0], BENCH[1]), BENCH[1]);
      if (player.current) player.current.rotation.y = LAPAU[4];
    } else {
      player.current?.position.set(view.x, floor + h.y, view.z);
      if (player.current) player.current.rotation.y = heading.current;
    }
    if (shade.current) {
      shade.current.visible = !shadows || h.y > 0;
      shade.current.position.set(view.x, floor + 0.15, view.z);
    }
    const wheels = bike.current;
    if (wheels) {
      wheels.position.set(view.bike[0], groundY(view.bike[0], view.bike[1]) + 0.08, view.bike[1]);
      if (view.riding) wheels.rotation.y = heading.current;
    }

    // The dog, following the player's own footsteps so it never gets stuck.
    const chasing = Boolean(store.progress.active?.chasing);
    if (chasing && !store.panel) {
      const path = trail.current;
      const last = path[path.length - 1] ?? [view.dog[0], view.dog[1]];
      if (Math.hypot(view.x - last[0], view.z - last[1]) > 0.8 || !path.length) path.push([view.x, view.z]);
      let step = (view.riding ? DOG_SPRINT : DOG_SPEED) * delta;
      while (step > 0 && path.length) {
        const [tx, tz] = path[0];
        const d = Math.hypot(tx - view.dog[0], tz - view.dog[1]);
        if (d <= step) {
          view.dog = [tx, tz];
          path.shift();
          step -= d;
        } else {
          view.dog = [view.dog[0] + ((tx - view.dog[0]) / d) * step, view.dog[1] + ((tz - view.dog[1]) / d) * step];
          step = 0;
        }
      }
      timers.current.bark -= delta;
      if (timers.current.bark < 0) {
        timers.current.bark = 0.9;
        sound.playBark();
      }
    } else if (!chasing) {
      trail.current.length = 0;
      view.dog = [DOG_HOME[0], DOG_HOME[1]];
    }
    const dogMesh = dog.current;
    if (dogMesh) {
      dogMesh.position.set(view.dog[0], groundY(view.dog[0], view.dog[1]) + (chasing ? Math.abs(Math.sin(state.clock.elapsedTime * 14)) * 0.14 : 0), view.dog[1]);
      dogMesh.rotation.y = Math.atan2(view.x - view.dog[0], view.z - view.dog[1]);
      dogMesh.visible = Math.hypot(view.x - view.dog[0], view.z - view.dog[1]) < 60 + CHASE_FROM;
    }

    // What being here does: errand steps, things picked up, places found.
    const change = tick(store.progress, [view.x, view.z], view.riding, view.dog);
    if (change.progress !== store.progress) {
      store.apply(change);
      if (change.caught) {
        if (view.riding) view.bike = [view.x, view.z];
        view.riding = false;
        [view.x, view.z] = CHECKPOINT;
      } else if (change.progress.coins > store.progress.coins) sound.playFanfare();
      else if (stepOf(change.progress)?.kind !== "flee") sound.playScore();
    }

    // Who can be spoken to, or where one can sit.
    // The bench wins only when it is nearer than whoever is standing by it.
    const seat = Math.hypot(view.x - BENCH[0], view.z - BENCH[1]);
    let near: Near = seat < 1.7 && !view.riding ? "bench" : null;
    let best = near ? seat : 2.8;
    for (const [id, npc] of Object.entries(NPCS)) {
      const d = Math.hypot(view.x - npc.at[0], view.z - npc.at[1]);
      if (d < best) [near, best] = [id as NpcId, d];
    }
    if (near !== store.near) store.setNear(near);

    const t = timers.current;
    t.zones += delta;
    if (t.zones > 0.4) {
      t.zones = 0;
      for (const { key } of world) zones.current[key] = zoneOf(key, view.x, view.z, zones.current[key]);
    }
    t.save += delta;
    if (t.save > 2) {
      t.save = 0;
      store.savePosition([view.x, view.z], view.bike);
    }
    // Keep the directions current, and drop them on arrival.
    t.path += delta;
    if (store.waypoint && t.path > 1) {
      t.path = 0;
      if (Math.hypot(view.x - store.waypoint[0], view.z - store.waypoint[1]) < 6) {
        store.setWaypoint(null);
        useKampung.getState().update(useKampung.getState().progress, "Sampai di tujuan!");
      } else useKampung.setState({ path: route([view.x, view.z], store.waypoint) });
    }
    if (!store.panel) {
      sounds.current.forEach((wait, i) => {
        const next = wait - delta;
        const { every, play } = AMBIENCE[i];
        if (next <= 0) play(0);
        sounds.current[i] = next > 0 ? next : every[0] + Math.random() * (every[1] - every[0]);
      });
    }

    // Camera: behind and above, drawn in when a house would hide the player, and kept over the land.
    const lens = state.camera as THREE.PerspectiveCamera;
    const portrait = state.size.width < state.size.height;
    const boom = ((portrait ? 9 : 7) + (view.riding ? 1 : 0)) * view.zoom;
    const full = boom * Math.cos(view.pitch);
    /** How far back the camera can go that way before meeting a wall or its eaves. */
    const clear = (yaw: number) => {
      let r = 0.4;
      while (r < full && !blocksView(view.x - Math.sin(yaw) * (r + 0.4), view.z - Math.cos(yaw) * (r + 0.4), 0.55)) r += 0.4;
      return Math.min(r, full);
    };
    const sheltered = underCanopy(view.x, view.z);
    let free = sheltered ? Math.min(full, 2.4) : clear(view.yaw);
    // Standing with a wall at the back, it swings round to the open side by itself.
    if (free < 3 && !sheltered && !moving && !view.sitting && state.clock.elapsedTime - view.draggedAt > 1.2) {
      let turn = 0;
      let most = free + 0.8;
      for (const t of [0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, Math.PI]) {
        const room = Math.min(clear(view.yaw + t), 4);
        if (room > most) [turn, most] = [t, room];
      }
      if (turn) {
        view.yaw += Math.sign(turn) * Math.min(Math.abs(turn), 3 * delta);
        free = clear(view.yaw);
      }
    }
    // Squeezed between two walls, look down from above instead.
    const squeezed = !sheltered && free < 1.6;
    const [fx, fz] = [Math.sin(view.yaw), Math.cos(view.yaw)];
    const reach = Math.max(1.1, free);
    distance.current = THREE.MathUtils.damp(distance.current, reach, reach < distance.current ? 14 : 3, delta);
    const back = distance.current;
    const [ex, ez] = [view.x - fx * back, view.z - fz * back];
    // Near the gorge the camera climbs, so the drop can be seen.
    const onBridge = deckY(view.x, view.z) !== null;
    const rim = view.x < -90 && !onBridge ? Math.max(0, 1 - nearestOn(CLIFF, view.x, view.z).d / 40) : 0;
    // Pushed in by a wall it stays low, under the eaves, and looks at the player.
    const open = Math.min(1, back / full);
    let ey = floor + (squeezed ? 6.8 : 1.9 + (boom * Math.sin(view.pitch) - 0.4) * open * open) + rim * 7 + h.y * 0.4;
    // A bank halfway must not cut the line of sight.
    if (!onBridge) ey = Math.max(ey, groundY(ex, ez) + 1.5, 2 * (groundY((view.x + ex) / 2, (view.z + ez) / 2) + 0.8) - floor - 0.9);
    eye.current.set(ex, ey, ez);
    if (lens.position.distanceTo(eye.current) > 30) lens.position.copy(eye.current);
    else lens.position.lerp(eye.current, 1 - Math.exp(-12 * delta));
    const beyond = 3.5 * open * open + rim * 6;
    lens.lookAt(view.x + fx * beyond, floor + 1.2 - rim * 6 + h.y * 0.4, view.z + fz * beyond);
    if (process.env.NODE_ENV !== "production" && view.drone) {
      lens.position.set(view.x, floor + view.drone, view.z + view.drone * 0.02);
      lens.lookAt(view.x, floor, view.z);
    }
    state.scene.fog?.color.copy(HAZE);
    if (state.scene.background instanceof THREE.Color) state.scene.background.copy(HAZE);
    const fov = portrait ? 68 : 55;
    if (lens.fov !== fov) {
      lens.fov = fov;
      lens.updateProjectionMatrix();
    }
    horizon.current?.position.set(lens.position.x, 0, lens.position.z);

    // Only the squares in view are drawn; the instance lists change when that set does.
    lens.updateMatrixWorld();
    frustum.current.setFromProjectionMatrix(clip.current.multiplyMatrices(lens.projectionMatrix, lens.matrixWorldInverse));
    let signature = "";
    const seen = world.map((square) => {
      // Squares just behind stay in, so their shadows do not pop.
      const close = Math.hypot(square.sphere.center.x - view.x, square.sphere.center.z - view.z) < 55;
      const zone: Zone | null = close || frustum.current.intersectsSphere(square.sphere) ? (zones.current[square.key] ?? "far") : null;
      signature += zone ? zone[0] : "-";
      return zone;
    });
    if (signature !== shown.current) {
      shown.current = signature;
      const low = quality === "low";
      for (const kind of KINDS) {
        const wanted = world.filter((_, i) => {
          const zone = seen[i];
          if (!zone) return false;
          if (kind === "house") return zone === "far";
          if (FITTINGS.includes(kind)) return zone === "near";
          if (TRIMMINGS.includes(kind)) return zone === "near" && !low;
          if (low && (kind === "tree" || kind === "fruit" || kind === "banana" || kind === "cable")) return zone === "near";
          if (kind === "tree" || kind === "palm") return zone !== "far" || quality === "high";
          return zone !== "far";
        });
        fill(pools[kind], wanted.map((square) => square.packed[kind]));
      }
    }
  });

  return (
    <group>
      <Evening shadows={shadows} size={quality === "high" ? 2048 : 1024} />
      {assets.view.land.map((geometry, i) => (
        <mesh key={i} geometry={geometry} material={assets.material} receiveShadow />
      ))}
      <mesh geometry={assets.view.fixtures} material={assets.roofMaterial} receiveShadow />
      <mesh ref={horizon} geometry={assets.view.horizon} material={assets.horizonMaterial} frustumCulled={false} />
      {KINDS.map((kind) => (
        <primitive key={kind} object={pools[kind]} />
      ))}

      {assets.marks.meshes.map((m) => (
        <mesh key={m.key} geometry={m.geometry} material={assets.roofMaterial} castShadow receiveShadow />
      ))}
      {assets.marks.signs.map((s) => (
        <group key={s.key} position={s.position} rotation-y={s.turn}>
          <SignBoard sign={{ text: s.text, position: [0, 0, 0], rotationY: 0, width: s.width, height: s.width / 8, background: s.background, color: s.color }} />
        </group>
      ))}

      <Life material={assets.material} />
      <Waypoint />

      <mesh ref={dog} geometry={assets.dog} material={assets.material} castShadow />
      <mesh ref={bike} geometry={assets.bike} material={assets.material} rotation-y={0.6} castShadow />
      {/* The safe yard, shown while the dog is after you. */}
      <SafeRing />

      <mesh ref={shade} geometry={assets.patch} material={assets.patchMaterial} />
      <group ref={player}>
        <mesh geometry={assets.ghost} material={assets.ghostMaterial} renderOrder={1} />
        <group scale={KID_SCALE}>
          <Walker parts={parts} material={assets.material} motion={motion} />
        </group>
      </group>
    </group>
  );
}
