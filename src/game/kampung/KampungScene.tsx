"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { CLIFF } from "@/config/guguak";
import { DEFAULT_LOOK, type CharacterLook } from "@/config/character";
import { controls } from "@/game/controls/controlState";
import { SignBoard } from "@/game/environment/Village";
import * as sound from "@/lib/audio";
import { CHASE_FROM, DOG_HOME, NPCS, SAFE, SPAWN, stepOf, tick, WARES, type NpcId } from "@/shared/kampung/missions";
import { CALM, cool, MOVES, press, step, type Fighter } from "@/shared/kampung/combat";
import { BENCH, LAPAU, MOSQUE, PLAZA } from "@/shared/kampung/places";
import { drive, MOTORED, VEHICLES, type Motored, type VehicleKind } from "@/shared/kampung/vehicles";
import { route } from "@/shared/kampung/route";
import { deckY, groundY, nearestOn } from "@/shared/kampung/terrain";
import { cling, dash, FLIGHT, fly, kickOff, leap, stranded, type Flyer } from "@/shared/kampung/flight";
import { blocksView, CHUNK, findWall, inSawah, inGang, move, onRoad, PONDS, resolve, surfaceAt, underCanopy, walkable, zoneOf, type Zone } from "@/shared/kampung/world";
import { kampungView as view, useKampung, type Near } from "@/store/kampung";
import { QUALITY_PRESETS } from "@/config/quality";
import { useQualityLevel, useSettings } from "@/store/settings";
import { villageShown } from "@/store/villageLoad";
import { strike } from "./actors";
import { leafTexture, PASSER, Sky, SUN_WAY, sway, surface, type Surface } from "./atmosphere";
import { Drift, Finish, Water } from "./effects";
import { HeroHouses } from "./HeroHouses";
import { ancientLandmarks, ancientPieces } from "./ancient";
import { wildPieces } from "./wild";
import { arena, Foes } from "./Foes";
import { HeroModel } from "./HeroModel";
import heroModel from "@/config/heroModel.json";
import { Mist } from "./Mist";
import { HERO, heroMaterial, heroParts, type HeroParts } from "./heroBody";
import { tiger, TigerFx } from "./power";
import { FEATURES } from "@/config/features";
import { answer as defend, FOES, stagger, taken, tickFoe } from "@/shared/kampung/foes";
import { nearPlants } from "./trees";
import { landmarks } from "./landmarks";
import { Targets } from "./targets";
import { KINDS, layout, type Kind } from "./layout";
import { Beacon, KID_SCALE, Life } from "./life";
import { dogGeometry, scenery, unitPieces } from "./models";
import { bikeGeometry, carGeometry, maticGeometry, motorGeometry, wheelGeometry, WHEELS } from "./people";
import { fill, pool } from "./pool";

const WALK = 3.2;
const RUN = 5.4;
const SPRINT = 8.2;
/** The tiger's legs: what a held sprint builds up to, awake or not. */
const SUPER = 18;
const SUPER_AWAKE = 26;
const DOG_SPEED = 5;
/** Faster against a bicycle, or there is no chase. */
const DOG_SPRINT = 7.6;
/** Warm evening haze, to go with the sky. */
const HAZE = new THREE.Color(FEATURES.modern ? "#dcc7ad" : "#d3cdbb");
/** The low western sun, as seen from the player. */
const SUN = new THREE.Vector3(...SUN_WAY);
/** Back here if the dog catches up. */
const CHECKPOINT = onRoad(70, 58);
/** Roofs are seen from below as well; everything else is closed. */
const TWO_SIDED: Kind[] = ["house"];
/** Which surface each kind of piece wears; the rest are only speckled. */
const WEARS: Partial<Record<Kind, Exclude<Surface, "grit">>> = FEATURES.ancient ? { wall: "boards", plank: "boards" } : { wall: "plaster", plank: "boards", roof: "sheet", roofOld: "sheet", gable: "sheet" };
const LEAFY: Kind[] = ["leaves", "tufts", "bush"];
const SHADOWED: Kind[] = ["wall", "plank", "roof", "roofOld", "gable", "porch", "terrace", "stilt", "fence", "tree", "fruit", "palm", "banana", "bamboo", "pole", "cart", "scooter", "leaves", "tufts", "plinth", "steps", "dish", "laundry", "crownA", "crownB", "thicket", "rock"];
/** Small fittings, drawn only up close. */
/** Full trees, drawn only in the squares right around the player. */
const GROWN: Kind[] = ["crownA", "crownB", "thicket"];
/** What they stand in for. */
const CARDED: Kind[] = ["tree", "fruit", "leaves", "bamboo", "tufts"];
const DETAIL = 34;
const FITTINGS: Kind[] = ["door", "window", "shutter", "fence", "steps", "laundry", "pot", "drum", "signboard", "cart", "scooter", "rock"];
const TRIMMINGS: Kind[] = ["gutter", "pipe", "rice", "grass", "bush", "fern"];

/** Made once a visit to the page and kept: coming back to the village does not work it out again. */
const kept = <T,>(make: () => T) => {
  let made: T | undefined;
  return () => (made ??= make());
};
const villageLayout = kept(layout);
const villageScenery = kept(scenery);
const villageLandmarks = kept(FEATURES.ancient ? ancientLandmarks : landmarks);
/** The heavy sums, done by the loader before the scene is put up. */
export function prepareVillage() {
  villageLayout();
  villageScenery();
  villageLandmarks();
}

/** Those with engines only where the age allows them. */
const RIDES: readonly Motored[] = FEATURES.modern ? MOTORED : [];
const MODERN_PIECES = ["dish", "pole", "cable", "scooter"];

type Mode = "guard" | "elak" | "idle" | "move" | "ride" | "drive" | "sit" | "air" | "charge" | "leap" | "glide" | "land" | "dash" | "slam" | "wall";
type Motion = { current: { mode: Mode; speed: number; fight: Fighter; roll: number; charge: number } };
/** Where the body is when it is not simply on the ground. */
const ON_FOOT = { y: 0, vy: 0, airborne: false, power: false, gliding: false, roll: 0, dash: 0, slam: false };
/** No scrapping in the mosque yard. */
const sacred = (x: number, z: number) => Math.hypot(x - PLAZA.x, z - PLAZA.z) < 26 || Math.hypot(x - MOSQUE[0], z - MOSQUE[1]) < 24;

/** The player: limbs that swing when walking, pump when running, and fold up to ride or sit. */
function Walker({ parts, material, motion }: { parts: HeroParts; material: THREE.Material; motion: Motion }) {
  const hips = useRef<THREE.Group>(null);
  const torso = useRef<THREE.Group>(null);
  // Thighs 0-1, shins 2-3, arms 4-5, forearms 6-7.
  const limbs = useRef<(THREE.Group | null)[]>([]);
  const limb = (i: number) => (group: THREE.Group | null) => {
    limbs.current[i] = group;
  };
  const phase = useRef(0);
  const eyes = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const lids = useRef<THREE.Group>(null);
  const brows = useRef<(THREE.Mesh | null)[]>([]);
  const claws = useRef<(THREE.Group | null)[]>([]);
  useFrame(({ clock }, delta) => {
    const { mode, speed, fight, roll, charge } = motion.current;
    const crouch = mode === "charge" ? 0.35 + charge * 0.65 : mode === "land" ? 0.85 : mode === "elak" ? 0.7 : mode === "guard" ? 0.3 : 0;
    const guard = mode === "guard";
    const glide = mode === "glide";
    const leaping = mode === "leap";
    const dashing = mode === "dash";
    const slam = mode === "slam";
    const wall = mode === "wall";
    if (eyes.current) eyes.current.visible = tiger.glow > 0.05;
    for (const claw of claws.current) {
      if (!claw) continue;
      claw.visible = tiger.glow > 0.05;
      claw.scale.setScalar(tiger.glow);
    }
    const ride = mode === "ride";
    // In the saddle of a motorbike or the seat of a car, the legs are still.
    const driving = mode === "drive";
    const sit = mode === "sit";
    const air = mode === "air";
    // Running up or along a wall the legs go as on the ground.
    const moving = mode === "move" || wall;
    const run = moving && (speed > 3.8 || wall);
    const racing = run && !wall && speed > 11;
    const was = Math.sin(phase.current);
    // Cadence follows the ground covered, so the feet do not slide.
    phase.current += delta * (ride ? speed * 0.8 : wall ? 20 : moving ? Math.min(23, speed * (run ? 1.75 : 2.7)) : 0);
    const stride = moving ? Math.sin(phase.current) : 0;
    if (moving && Math.sign(stride) !== Math.sign(was)) sound.playStep(run ? 1 : 0.6);
    const bend = (group: THREE.Group | null, x: number, z = 0) => {
      if (!group) return;
      group.rotation.x = THREE.MathUtils.damp(group.rotation.x, x, 16, delta);
      group.rotation.z = THREE.MathUtils.damp(group.rotation.z, z, 16, delta);
    };
    // How far into a blow, out and back.
    const swing = fight.move ? Math.sin(Math.PI * Math.min(1, fight.t / MOVES[fight.move].time)) : 0;
    const blow = fight.move;
    const hip = driving ? 0.82 : ride ? 0.98 : sit ? 0.66 : glide ? 0.75 : HERO.hip - 0.34 * crouch ** 1.5 + Math.abs(stride) * (run ? 0.065 : 0.03);
    if (hips.current) hips.current.position.y = THREE.MathUtils.damp(hips.current.position.y, hip, 14, delta);
    bend(torso.current, slam ? 0.5 : dashing ? 0.2 : racing ? 0.68 : wall ? 0.3 : blow === "terkam" ? 0.6 * swing : glide ? 0.15 : leaping ? -0.12 : crouch ? crouch * 0.75 : ride ? 0.4 : driving ? 0.12 : blow === "tendang" ? -0.3 * swing : run ? 0.34 : moving ? 0.08 : air ? 0.15 : 0);
    if (torso.current) torso.current.rotation.y = blow === "pukul" || blow === "cakar" ? swing * 0.8 : blow === "pukul2" || blow === "cakar2" ? -swing * 0.8 : 0;
    const still = mode === "idle";
    const time = clock.elapsedTime;
    if (torso.current) {
      // The shoulders answer the hips at a walk, and the chest rises with each breath at rest.
      if (moving) torso.current.rotation.y -= stride * (run ? 0.14 : 0.07);
      torso.current.scale.set(1, 1 + (still ? Math.sin(time * 2.1) * 0.006 : 0), 1);
    }
    // The head stays level over a leaning body, and looks about when there is nothing to do.
    if (head.current && torso.current) {
      const lean = torso.current.rotation.x + (hips.current?.rotation.x ?? 0);
      head.current.rotation.x = THREE.MathUtils.damp(head.current.rotation.x, -lean * 0.75 + (still ? Math.sin(time * 0.7) * 0.03 : 0), 12, delta);
      head.current.rotation.y = THREE.MathUtils.damp(head.current.rotation.y, still ? Math.sin(time * 0.43) * Math.sin(time * 0.17) * 0.55 : -torso.current.rotation.y * 0.7, 6, delta);
    }
    // A blink every few seconds; the brows come down to fight, to gather, and while the tiger shows.
    if (lids.current) lids.current.visible = time % 3.7 < 0.13;
    const fierce = blow || slam || guard || dashing || mode === "charge" || tiger.glow > 0.05;
    brows.current.forEach((brow, i) => {
      if (!brow) return;
      const side = i === 0 ? -1 : 1;
      brow.rotation.z = THREE.MathUtils.damp(brow.rotation.z, fierce ? side * 0.38 : side * -0.06, 14, delta);
      brow.position.y = THREE.MathUtils.damp(brow.position.y, HERO.brow[1] - (fierce ? 0.012 : 0), 14, delta);
    });
    // The spinning kick turns the whole body round once.
    if (hips.current) {
      hips.current.rotation.y = blow === "putar" ? (fight.t / MOVES.putar.time) * Math.PI * 2 : 0;
      // Gliding, the whole body lies along the wind and banks into its turns.
      hips.current.rotation.x = THREE.MathUtils.damp(hips.current.rotation.x, glide ? 1.15 : dashing ? 1.35 : blow === "udara" ? 0.5 * swing : 0, dashing ? 18 : 7, delta);
      hips.current.rotation.z = THREE.MathUtils.damp(hips.current.rotation.z, glide || wall ? roll * 0.6 : mode === "elak" ? 0.45 : 0, 10, delta);
    }
    for (const i of [0, 1]) {
      const side = i === 0 ? -1 : 1;
      const turn = Math.sin(phase.current + i * Math.PI);
      let thigh = driving ? -1.4 : ride ? -1.05 + turn * 0.3 : sit ? -1.55 : air ? -0.7 - i * 0.3 : stride * side * (run ? 1.15 : 0.65);
      let knee = driving ? 1.3 : ride ? 1 - turn * 0.25 : sit ? 1.55 : air ? 1.2 : Math.max(0, -stride * side) * (run ? 1.9 : 0.8) + (run ? 0.25 : 0);
      let arm = driving || ride ? -1.25 : sit ? -0.5 : air ? -2.2 : -stride * side * (run ? 1.45 : 0.75) - (run ? 0.35 : 0);
      // Index 0 is the left side, 1 the right.
      if (blow === "pukul" || blow === "pukul2") {
        const lead = blow === "pukul" ? 1 : 0;
        arm = i === lead ? -1.65 * swing : -0.9 * swing;
      }
      if ((blow === "tendang" || blow === "putar") && i === 1) [thigh, knee] = [-1.75 * swing, 0.3 * (1 - swing)];
      if (blow === "tendang" || blow === "putar") arm = -0.6 * swing;
      // Claws: one arm sweeps across, then the other, then both come down together.
      if ((blow === "cakar" && i === 1) || (blow === "cakar2" && i === 0)) arm = -2.1 * swing;
      if (blow === "terkam") arm = -2.5 * swing;
      if (blow === "udara") [thigh, knee, arm] = i === 1 ? [-1.8 * swing, 0.15, 0.8 * swing] : [0.3, 1.4, 0.8 * swing];
      let spread = side * (ride || driving ? 0.06 : air ? 0.5 : blow === "putar" ? 1.2 : 0.18);
      // The elbow: how far each forearm is folded forward.
      let elbow = driving || ride ? -0.4 : sit ? -0.9 : air ? -0.45 : !moving ? -0.14 : run ? -1.35 + stride * side * 0.3 : -0.3 + stride * side * 0.2;
      // A punching arm shoots out straight from the guard; the other stays up.
      if (blow === "pukul" || blow === "pukul2") elbow = i === (blow === "pukul" ? 1 : 0) ? -1.7 * (1 - swing) : -1.6;
      if ((blow === "cakar" && i === 1) || (blow === "cakar2" && i === 0)) elbow = -0.9 * (1 - swing) - 0.15;
      if (blow === "terkam") elbow = -0.8 * (1 - swing);
      if (glide || dashing) elbow = -0.08;
      if (racing) elbow = -0.25;
      if (slam) elbow = -0.6;
      if (leaping) elbow = -0.35;
      if (crouch) elbow = -0.5 - crouch * 0.4;
      if (guard) elbow = i ? -1.0 : -2.1;
      if (mode === "elak") elbow = -1.1;
      bend(limbs.current[6 + i], elbow);
      // A flutter in the limbs, so the body is never stiff in the air.
      const flutter = Math.sin(phase.current * 0.6 + i * 2.4 + clock.elapsedTime * 12) * 0.07;
      if (glide) [thigh, knee, arm, spread] = [0.22 + side * 0.1 + flutter, 0.45 + (i ? 0.3 : 0) + flutter, 0.55 + flutter, side * (1.25 + flutter)];
      // Off the ground: one knee driven up, arms swept down and back.
      // Flat out: the arms trail behind the body.
      if (racing) [arm, spread] = [0.95 + stride * side * 0.25, side * 0.3];
      if (dashing) [thigh, knee, arm, spread] = [0.3 + i * 0.25, 0.5 + i * 0.5, 1 + flutter, side * 0.45];
      if (slam) [thigh, knee, arm, spread] = [-1.3 - i * 0.2, 1.9, -2.7 + flutter, side * 0.3];
      if (leaping) [thigh, knee, arm, spread] = [i ? -1.35 : 0.3 + flutter, i ? 1.9 : 0.25, 0.75 + flutter, side * 0.45];
      // Gathering, and taking the weight of a landing, with a hand towards the ground.
      if (crouch) [thigh, knee, arm, spread] = [-1.15 * crouch - (i ? 0.25 : 0), 2 * crouch, mode === "land" && i ? -0.9 : 0.6 * crouch, side * 0.45];
      // Silat guard: low stance, one hand forward to meet the blow, the other by the chin.
      if (guard) [thigh, knee, arm, spread] = [i ? -0.75 : 0.1, i ? 0.8 : 0.45, i ? -1.35 : -0.75, side * -0.12];
      if (mode === "elak") [arm, spread] = [-0.5, side * 0.6];
      bend(limbs.current[i], thigh);
      bend(limbs.current[2 + i], knee);
      bend(limbs.current[4 + i], arm, spread);
    }
  });
  return (
    <group ref={hips} position-y={HERO.hip}>
      <group ref={torso}>
        <mesh renderOrder={2} geometry={parts.torso} material={material} castShadow />
        <group ref={head} position-y={HERO.neck}>
          <mesh renderOrder={2} geometry={parts.head} material={material} castShadow />
          <group ref={lids} visible={false}>
            {[-1, 1].map((side) => (
              <mesh key={side} renderOrder={2} geometry={parts.lid} material={material} position={[side * HERO.eye[0], HERO.eye[1], HERO.eye[2] - 0.002]} />
            ))}
          </group>
          {[-1, 1].map((side, i) => (
            <mesh key={side} ref={(node) => void (brows.current[i] = node)} renderOrder={2} geometry={parts.brow} material={material} position={[side * HERO.brow[0], HERO.brow[1], HERO.brow[2]]} />
          ))}
          <group ref={eyes} visible={false}>
            {[-1, 1].map((side) => (
              <mesh key={side} position={[side * HERO.eye[0], HERO.eye[1], HERO.eye[2] + 0.011]} scale={[1.2, 0.75, 0.4]}>
                <sphereGeometry args={[0.014, 10, 8]} />
                <meshBasicMaterial color={[3.2, 1.7, 0.15]} fog={false} />
              </mesh>
            ))}
          </group>
        </group>
        {[0, 1].map((i) => (
          <group key={i} ref={limb(4 + i)} position={[(i === 0 ? -1 : 1) * HERO.shoulder[0], HERO.shoulder[1], 0]}>
            <mesh renderOrder={2} geometry={parts.arm} material={material} castShadow />
            <group ref={limb(6 + i)} position-y={HERO.elbow}>
              <mesh renderOrder={2} geometry={parts.forearm} material={material} castShadow />
              <group ref={(node) => void (claws.current[i] = node)} position={[0, HERO.claw, 0.02]} visible={false}>
                {[-1, 0, 1].map((k) => (
                  <mesh key={k} position={[k * 0.028, -0.06, 0]} rotation={[Math.PI, 0, k * -0.2]}>
                    <coneGeometry args={[0.011, 0.14, 5]} />
                    <meshBasicMaterial color={[2.6, 1.2, 0.2]} transparent opacity={0.85} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} />
                  </mesh>
                ))}
              </group>
            </group>
          </group>
        ))}
      </group>
      {[0, 1].map((i) => (
        <group key={i} ref={limb(i)} position={[(i === 0 ? -1 : 1) * HERO.thigh[0], HERO.thigh[1], 0]}>
          <mesh renderOrder={2} geometry={parts.thigh} material={material} castShadow />
          <group ref={limb(2 + i)} position-y={HERO.knee}>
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
  const beat = useRef(0);
  useFrame(() => {
    const light = sun.current;
    if (!light) return;
    light.shadow.autoUpdate = false;
    if (beat.current++ % (size > 1024 ? 2 : 3)) return;
    light.shadow.needsUpdate = true;
    const y = groundY(view.x, view.z);
    light.position.set(view.x + SUN.x, y + SUN.y, view.z + SUN.z);
    light.target.position.set(view.x, y, view.z);
    light.target.updateMatrixWorld();
  });
  return (
    <>
      {/* Cool light from the sky against a warm low sun, so shaded sides and shadows read. */}
      <hemisphereLight args={["#e2e4ee", "#94805a", 2.35]} />
      <directionalLight
        ref={sun}
        key={`${shadows}${size}`}
        intensity={2.7}
        color="#ffbf7a"
        shadow-radius={2.5}
        castShadow={shadows}
        shadow-mapSize={[size, size]}
        shadow-camera-left={-42}
        shadow-camera-right={42}
        shadow-camera-top={42}
        shadow-camera-bottom={-42}
        shadow-camera-near={1}
        shadow-camera-far={110}
        shadow-bias={-0.0015}
        shadow-normalBias={0.22}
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

  // Follows the setting, so choosing High part-way through brings all of it back.
  const pbr = quality === "high";
  const assets = useMemo(() => {
    const unit = unitPieces();
    const plants = nearPlants();
    unit.bush.dispose();
    const wild = wildPieces();
    // Thatch, plank doors and bamboo fences take the place of today's.
    const old = FEATURES.ancient ? ancientPieces() : null;
    if (old) for (const key of Object.keys(old) as (keyof typeof old)[]) unit[key].dispose();
    /** Roughness and metal on capable devices, plain diffuse on weak ones. */
    const solid = (roughness: number, metalness = 0, side: THREE.Side = THREE.FrontSide) =>
      pbr
        ? new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, side, roughness, metalness })
        : new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side });
    return {
      ...unit,
      ...wild,
      ...old,
      bush: plants.bush,
      crownA: plants.crownA,
      crownB: plants.crownB,
      thicket: plants.clump,
      leafage: new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: "#0d1505" }),
      glass: pbr ? new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.12, metalness: 0.5 }) : new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
      scooter: motorGeometry(),
      plaster: solid(0.9),
      boards: solid(0.76),
      sheet: solid(0.48, 0.3, THREE.DoubleSide),
      foliage: ((map) => new THREE.MeshLambertMaterial({ map, color: "#9cc45c", vertexColors: true, alphaTest: 0.5, side: THREE.DoubleSide }))(leafTexture()),
      marks: villageLandmarks(),
      view: villageScenery(),
      dog: dogGeometry(),
      bike: bikeGeometry(),
      // Drivable ones have their wheels apart, so they can turn.
      motor: motorGeometry(false),
      matic: maticGeometry(false),
      mobil: carGeometry(false),
      wheels: Object.fromEntries(MOTORED.map((k) => [k, wheelGeometry(WHEELS[k].radius, WHEELS[k].tyre)])) as Record<Motored, THREE.BufferGeometry>,
      horizonMaterial: new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide }),
      patch: new THREE.CircleGeometry(0.34, 10).rotateX(-Math.PI / 2),
      // Shows the player's outline through whatever hides them.
      ghost: new THREE.CapsuleGeometry(0.2, 0.75, 3, 8).translate(0, 0.76, 0),
      ghostMaterial: new THREE.MeshBasicMaterial({ color: "#ffe2a0", depthFunc: THREE.GreaterDepth, depthWrite: false, fog: false }),
      patchMaterial: new THREE.MeshBasicMaterial({ color: "#000000", transparent: true, opacity: 0.25, depthWrite: false }),
    };
  }, [pbr]);
  useEffect(() => {
    const on = quality !== "low";
    sway(assets.foliage, on);
    sway(assets.leafage, on);
    // Relief on the ground covers most of the screen, so only High pays for it.
    const full = quality === "high";
    surface(assets.material, "grit", on, false);
    surface(assets.roofMaterial, "grit", on, false);
    for (const kind of ["plaster", "boards", "sheet"] as const) surface(assets[kind], kind, on, full);
  }, [assets, quality]);
  const world = useMemo(() => villageLayout(), []);
  const pools = useMemo(() => {
    const total = (kind: Kind) => world.reduce((sum, c) => sum + c.packed[kind].count, 0);
    return Object.fromEntries(
      KINDS.map((kind) => {
        const worn = WEARS[kind];
        const mesh = pool(assets[kind], GROWN.includes(kind) || kind === "bush" ? assets.leafage : LEAFY.includes(kind) ? assets.foliage : worn ? assets[worn] : TWO_SIDED.includes(kind) ? assets.roofMaterial : assets.material, total(kind));
        mesh.castShadow = SHADOWED.includes(kind);
        mesh.receiveShadow = kind === "wall" || kind === "plank" || kind === "porch" || kind === "terrace";
        return [kind, mesh];
      }),
    ) as Record<Kind, THREE.InstancedMesh>;
  }, [assets, world]);
  const parts = useMemo(() => heroParts(style, !worn.outfit), [style, worn.outfit]);
  useEffect(() => () => Object.values(parts).forEach((g) => g.dispose()), [parts]);
  const skin = useMemo(() => heroMaterial(), []);
  useEffect(() => () => skin.dispose(), [skin]);
  const [ready, setReady] = useState(false);

  const player = useRef<THREE.Group>(null);
  const shade = useRef<THREE.Mesh>(null);
  const bike = useRef<THREE.Mesh>(null);
  const motored = useRef<Partial<Record<Motored, THREE.Group | null>>>({});
  const dog = useRef<THREE.Mesh>(null);
  const horizon = useRef<THREE.Mesh>(null);
  const motion = useRef({ mode: "idle" as Mode, speed: 0, fight: CALM as Fighter, roll: 0, charge: 0 });
  const heading = useRef(0);
  const body = useRef({ ...ON_FOOT, placed: false });
  /** Seconds Space has been down (null when not gathering), recovery after landing, the camera's dip, and the last safe ground. */
  const strength = useRef({
    held: null as number | null,
    landing: 0,
    dip: 0,
    since: 9,
    safe: [SPAWN[0], SPAWN[1]] as [number, number],
    /** Seconds of unbroken sprint: what a super sprint grows from. */
    sprint: 0,
    /** On a wall: climbing or running along it, and for how long. */
    wall: null as { climb: boolean; t: number } | null,
    /** Before the same or another wall can be taken again. */
    wallRest: 0,
    dashes: 0,
    dashRest: 0,
    energy: 1,
    awake: false,
    puff: 0,
    hp: 100,
    /** Seconds since last hurt. */
    hurtAgo: 9,
    /** How long the guard has been up, or null. */
    guardFor: null as number | null,
    dodge: null as { t: number; way: number } | null,
    dodgeRest: 0,
    /** This dash has already struck someone. */
    dashHit: false,
  });
  const speed = useRef(0);
  const keys = useRef(new Set<string>());
  const trail = useRef<[number, number][]>([]);
  const timers = useRef({ zones: 1, save: 0, bark: 0, path: 0, engine: 0, warned: 0 });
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
      [a.material, a.roofMaterial, a.dog, a.bike, a.motor, a.matic, a.mobil, ...Object.values(a.wheels), a.horizonMaterial, a.patch, a.patchMaterial, a.ghost, a.ghostMaterial, ...a.view.land, a.view.fixtures, a.view.water, a.view.horizon].forEach((x) => x.dispose());
      a.marks.meshes.forEach((m) => m.geometry.dispose());
      [a.plaster, a.boards, a.sheet, a.glass, a.leafage, a.foliage, a.foliage.map!].forEach((x) => x.dispose());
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
      view.glide = false;
      view.jumpHeld = false;
      view.dash = view.smash = view.surge = view.tiger = false;
      view.guard = view.dodge = view.ultimate = false;
      view.hp = 100;
      view.foe = null;
      view.prey = null;
      arena.reset();
      view.vehicle = "sepeda";
      view.attack = null;
      view.stamina = 1;
      // The motorbike waits by the lapau, the car on the road below the mosque.
      const spot = (x: number, z: number): [number, number, number] => {
        const [px, pz] = onRoad(x, z);
        const [qx, qz] = onRoad(px + 3, pz + 3);
        return [px, pz, Math.atan2(qx - px, qz - pz)];
      };
      view.holding = false;
      view.parked = { motor: spot(LAPAU[0] - 6, LAPAU[1] - 6), matic: spot(PLAZA.x - 26, PLAZA.z - 22), mobil: spot(PLAZA.x + 24, PLAZA.z - 30) };
      useKampung.setState({ trouble: { level: 0, cool: 0 } });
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
      if (e.code === "KeyJ" && !e.repeat) view.attack = "pukul";
      if (e.code === "KeyK" && !e.repeat) view.attack = "tendang";
      if (e.code === "KeyH" && !e.repeat) view.horn = true;
      if (e.code === "KeyL" && !e.repeat) view.attack = "cakar";
      if (e.code === "KeyX" && !e.repeat) view.dash = true;
      if (e.code === "KeyG" && !e.repeat) view.smash = true;
      if (e.code === "KeyT" && !e.repeat) view.surge = true;
      if (e.code === "KeyZ" && !e.repeat) view.dodge = true;
      if (e.code === "KeyU" && !e.repeat) view.ultimate = true;
      if (e.code === "KeyE" && !e.repeat) {
        if (store.near && !view.holding) store.interact();
        else view.use = true;
      }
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
      if (view.riding && view.vehicle === "sepeda") view.bike = [view.x, view.z];
      view.riding = false;
      PASSER.value.z = 0;
      useKampung.getState().savePosition([view.x, view.z], view.bike);
      useKampung.setState({ dialog: null, near: null, note: null, panel: null });
    };
  }, []);

  // Past this the village's extra pixels cost far more than they show. The other games keep their own.
  const setDpr = useThree((s) => s.setDpr);
  useEffect(() => {
    const full = Math.min(window.devicePixelRatio, QUALITY_PRESETS[quality].dpr);
    setDpr(Math.min(full, 1.25));
    return () => setDpr(full);
  }, [quality, setDpr]);
  // The village is far bigger than the other games' grounds.
  const get = useThree((s) => s.get);
  useEffect(() => {
    const { scene, camera } = get();
    const fog = scene.fog as THREE.Fog | null;
    const lens = camera as THREE.PerspectiveCamera;
    const before = { near: fog?.near ?? 34, far: fog?.far ?? 88, clip: lens.far };
    if (fog) Object.assign(fog, FEATURES.modern ? { near: 70, far: 430 } : { near: 48, far: 390 });
    Object.assign(lens, { far: 1300 });
    lens.updateProjectionMatrix();
    return () => {
      if (fog) Object.assign(fog, { near: before.near, far: before.far });
      scene.environmentIntensity = 1;
      Object.assign(lens, { far: before.clip });
      lens.updateProjectionMatrix();
    };
  }, [get]);

  // Every shader is handed to the driver at once, behind the loading cover, so it can build them side by side and
  // nothing stalls the first time it comes into view.
  useEffect(() => {
    const { gl, scene, camera } = get();
    // Asking after errors makes the page wait for each program in turn.
    gl.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
    // High draws into a half-float picture first, which needs its own versions of the programs.
    const target = quality === "high" ? new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }) : null;
    gl.setRenderTarget(target);
    gl.compile(scene, camera);
    gl.setRenderTarget(null);
    target?.dispose();
    return () => {
      gl.debug.checkShaderErrors = true;
    };
  }, [assets, pools, quality, get]);
  const drawn = useRef(0);

  useFrame((state, raw) => {
    if (!ready) return;
    // A few whole frames on the screen before the cover comes off.
    if (drawn.current < 8 && ++drawn.current === 8) villageShown();
    const delta = Math.min(raw, 0.05);
    const store = useKampung.getState();
    const held = keys.current;
    const has = (...codes: string[]) => (codes.some((c) => held.has(c)) ? 1 : 0);
    const busy = Boolean(store.dialog || store.panel || view.turned);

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
    // Getting on and off whatever is at hand.
    const stands = (kind: VehicleKind): readonly [number, number] => (kind === "sepeda" ? view.bike : [view.parked[kind][0], view.parked[kind][1]]);
    if (view.mount && body.current.airborne) view.mount = false;
    if (view.mount) {
      view.mount = false;
      if (view.riding) {
        view.riding = false;
        if (view.vehicle === "sepeda") view.bike = [view.x, view.z];
        else view.parked[view.vehicle] = [view.x, view.z, heading.current];
        speed.current = 0;
        const out = VEHICLES[view.vehicle].radius + 0.6;
        [view.x, view.z] = move([view.x, view.z], [view.x + Math.cos(heading.current) * out, view.z - Math.sin(heading.current) * out], 0.35);
      } else if (!busy) {
        const reachable = (["sepeda", ...RIDES] as const).find((k) => Math.hypot(view.x - stands(k)[0], view.z - stands(k)[1]) < (k === "mobil" ? 3.2 : 2.6));
        if (reachable) {
          view.vehicle = reachable;
          view.riding = true;
          view.sitting = false;
          [view.x, view.z] = stands(reachable);
          if (reachable !== "sepeda") heading.current = view.yaw = view.parked[reachable][2];
          speed.current = 0;
          sound.playBell();
        }
      }
    }
    const vehicle = view.riding ? VEHICLES[view.vehicle] : null;

    const moving = push > 0.15;
    // Getting up is just walking off.
    if (view.sitting && (moving || view.jump)) view.sitting = false;
    const f = body.current;
    const power = strength.current;
    if (!f.placed) [f.y, f.placed] = [groundY(view.x, view.z), true];
    /** Put down somewhere else: whatever was going on in the air is over. */
    const setDown = () => {
      Object.assign(f, ON_FOOT, { y: groundY(view.x, view.z) });
      power.held = null;
      power.landing = 0;
      power.sprint = 0;
      power.wall = null;
      speed.current = 0;
    };
    const flyer = (): Flyer => ({ x: view.x, z: view.z, y: f.y, vy: f.vy, speed: speed.current, heading: heading.current, airborne: f.airborne, power: f.power, gliding: f.gliding, roll: f.roll, dash: f.dash, slam: f.slam });
    const settle = ({ x, z, speed: pace, heading: way, ...rest }: Flyer) => {
      [view.x, view.z, speed.current, heading.current] = [x, z, pace, way];
      Object.assign(f, rest);
    };
    power.landing = Math.max(0, power.landing - delta);
    power.since += delta;
    // Tiger power: twenty seconds awake from full, half a minute to gather again.
    if (view.surge) {
      view.surge = false;
      if (power.awake) power.awake = false;
      else if (power.energy > 0.3 && !busy) {
        power.awake = true;
        tiger.bursts.push({ x: view.x, y: f.y, z: view.z, strength: 0.7 });
        sound.playThud(2);
        sound.playWind(1);
      }
    }
    if (!store.panel) power.energy = Math.max(0, Math.min(1, power.energy + delta * (power.awake ? -1 / 20 : 1 / 30)));
    if (power.energy <= 0) power.awake = false;
    const boost = power.awake ? 1.15 : 1;
    const shift = Boolean(has("ShiftLeft", "ShiftRight")) || view.run || view.glide;
    power.wallRest = Math.max(0, power.wallRest - delta);
    power.dashRest = Math.max(0, power.dashRest - delta);
    if (!f.airborne) power.dashes = 0;

    // Wall run: hold sprint into or along a wall, from the air or at full tilt.
    const able = !view.riding && !busy && !store.panel && !view.sitting;
    let clung: ReturnType<typeof findWall> = null;
    if (able && shift && !f.slam && !(f.dash ?? 0) && power.wallRest === 0 && (power.wall || f.airborne || speed.current > 9)) {
      const [hx, hz] = [Math.sin(heading.current), Math.cos(heading.current)];
      clung = findWall(view.x, view.z, f.y, 0.9, power.wall ? 0.3 : 1.7);
      if (clung && !power.wall) {
        // How squarely it is being run at: straight on climbs, at a slant runs along.
        const square = hx * clung.nx + hz * clung.nz;
        if (square < 0.15 && (moving || speed.current > 5)) {
          power.wall = { climb: square < -0.8, t: 0 };
          if (!f.airborne) power.sprint = 0;
          f.vy = 3;
          tiger.bursts.push({ x: view.x, y: f.y, z: view.z, strength: 0.15 });
        } else clung = null;
      }
    }
    if (power.wall && !store.panel) {
      const on = power.wall;
      on.t += delta;
      if (!clung || on.t > FLIGHT.wall.longest || (on.t > 0.25 && f.y - surfaceAt(view.x, view.z, f.y) < 0.05)) {
        // Over the top of a climb, or out of wall: carry on through the air.
        if (on.climb && on.t <= FLIGHT.wall.longest) {
          f.vy = 9;
          speed.current = 7;
        }
        power.wall = null;
        power.wallRest = 0.25;
      } else if (view.jump) {
        view.jump = false;
        settle(kickOff(flyer(), clung, view.yaw));
        power.wall = null;
        power.wallRest = 0.3;
        power.dashes = 0;
        power.since = 0;
        tiger.bursts.push({ x: view.x, y: f.y, z: view.z, strength: 0.35 });
        sound.playThud(1.5);
        sound.playSwish();
      } else {
        settle(cling(flyer(), clung, on.climb, delta));
      }
    }

    // Air dash.
    if (view.dash) {
      view.dash = false;
      if (able && f.airborne && !f.slam && power.dashRest === 0 && power.dashes < FLIGHT.dash.perFlight + (power.awake ? 1 : 0)) {
        settle(dash(flyer(), { side, ahead, glide: false, yaw: view.yaw }, view.pitch));
        power.wall = null;
        power.wallRest = 0.1;
        power.dashes++;
        power.dashRest = power.awake ? 0.35 : FLIGHT.dash.cooldown;
        power.since = 9;
        tiger.bursts.push({ x: view.x, y: f.y - 0.5, z: view.z, strength: 0.1 });
        sound.playSwish();
        sound.playWind(1);
      }
    }

    // Ground smash: from the air straight down; from the ground with a short jump first.
    if (view.smash) {
      view.smash = false;
      if (able && !f.slam && !view.holding) {
        if (!f.airborne) f.vy = 10;
        Object.assign(f, { airborne: true, power: true, gliding: false, slam: true, dash: 0 });
        power.wall = null;
        power.held = null;
        sound.playSwish();
      }
    }

    // Elak: a quick step out of the way, towards the stick or straight back. Tangkis: held.
    power.dodgeRest = Math.max(0, power.dodgeRest - delta);
    if (view.dodge) {
      view.dodge = false;
      if (able && !f.airborne && power.dodgeRest === 0) {
        const [fx, fz] = [Math.sin(view.yaw), Math.cos(view.yaw)];
        const way = moving ? Math.atan2(fx * ahead - fz * side, fz * ahead + fx * side) : heading.current + Math.PI;
        power.dodge = { t: 0, way };
        power.dodgeRest = 0.7;
        power.held = null;
        motion.current.fight = CALM;
        sound.playSwish();
      }
    }
    if (power.dodge && (f.airborne || (power.dodge.t += delta) > 0.3)) power.dodge = null;
    const guarding = able && !f.airborne && !power.dodge && !view.holding && (view.guard || Boolean(has("KeyV")));
    power.guardFor = guarding ? (power.guardFor === null ? 0 : power.guardFor + delta) : null;

    // Space: a tap hops, holding gathers the tiger's strength and letting go leaps.
    const spaceDown = view.jumpHeld || Boolean(has("Space"));
    if (view.jump && !f.airborne && !busy && !view.riding && !view.holding && !store.panel) power.held = 0;
    view.jump = false;
    if (power.held !== null) {
      if (busy || view.riding || f.airborne) power.held = null;
      else if (spaceDown && power.held < FLIGHT.tap + FLIGHT.charge + 1) power.held += delta;
      else {
        settle(leap(flyer(), power.held, boost));
        if (f.power) {
          const strong = Math.min(1, (power.held - FLIGHT.tap) / FLIGHT.charge);
          tiger.bursts.push({ x: view.x, y: f.y, z: view.z, strength: 0.4 + strong * 0.6 });
          sound.playThud(1 + strong * 2);
          sound.playSwish();
          power.since = 0;
          power.landing = 0;
        }
        power.held = null;
      }
    }

    // Raja Harimau: with the strength full, one roar of claws all round that empties it.
    if (view.ultimate) {
      view.ultimate = false;
      if (able && !f.airborne && !view.holding && power.energy >= 0.95 && !sacred(view.x, view.z)) {
        power.energy = 0;
        power.awake = false;
        power.landing = 0.6;
        power.dip = 1;
        speed.current = 0;
        PASSER.value.z = 2;
        motion.current.fight = { ...CALM, move: "gempur", t: 0.05 };
        for (let i = 0; i < 8; i++) tiger.slashes.push({ x: view.x, y: f.y, z: view.z, heading: (i / 8) * Math.PI * 2, side: i % 2 ? 1 : -1, size: 2.4 });
        tiger.bursts.push({ x: view.x, y: f.y, z: view.z, strength: 2 });
        arena.strike("gempur", view.x, view.z, heading.current, 14);
        sound.playThud(3);
        sound.playWind(1);
        store.update(store.progress, "Auman Raja Harimau!");
      }
    }

    // Punching and kicking, on foot only.
    const t = timers.current;
    let fight = motion.current.fight;
    if (f.airborne && view.attack && !view.holding) {
      // One blow to a flight path: a diving kick that carries the body on.
      view.attack = null;
      if (!busy && !fight.move && !f.slam && !power.wall) {
        fight = { ...CALM, move: "udara" };
        speed.current = Math.min(30, speed.current + 6);
        sound.playSwish();
      }
    }
    if (view.attack && !view.holding) {
      if (!busy && !view.riding && !view.sitting) {
        if (sacred(view.x, view.z)) {
          if (state.clock.elapsedTime - t.warned > 4) {
            t.warned = state.clock.elapsedTime;
            store.update(store.progress, "Ini halaman masjid. Tidak boleh berkelahi di sini.");
          }
        } else {
          const before = fight.move;
          fight = press(fight, view.attack);
          if (fight.move && !before) sound.playSwish();
        }
      }
      view.attack = null;
    }
    // Quick hands, quicker with the tiger awake.
    const stepped = step(fight, delta * (power.awake ? 1.5 : 1.15));
    motion.current.fight = stepped.fighter;
    const now = stepped.fighter.move;
    if (now && now !== fight.move && now.startsWith("cakar")) sound.playSwish();
    /** Lands a blow on whoever is there, under the village's rules. */
    const land = (move: NonNullable<typeof now>) => {
      if (move === "tendang" || move === "putar" || move === "udara" || move === "gempur") view.kicked = true;
      if (move === "cakar" || move === "cakar2" || move === "terkam") {
        const size = move === "terkam" ? 1.5 : 1;
        for (const side of move === "terkam" ? [-1, 1] : [move === "cakar" ? 1 : -1]) tiger.slashes.push({ x: view.x, y: f.y, z: view.z, heading: heading.current, side, size });
      }
      // Too high above the street to reach anyone in it.
      if (sacred(view.x, view.z) || f.y - surfaceAt(view.x, view.z, f.y) > 2.5 || f.y - groundY(view.x, view.z) > 2.5) return;
      const felt = arena.strike(move, view.x, view.z, heading.current, power.awake ? 1 : 0);
      if (felt.length) {
        const blocked = felt.every((r) => r === "ditangkis");
        tiger.bursts.push({ x: view.x + Math.sin(heading.current) * 0.9, y: f.y + 0.6, z: view.z + Math.cos(heading.current) * 0.9, strength: 0.08 });
        if (blocked) sound.playTins();
        else {
          sound.playThud(2);
          power.dip = Math.max(power.dip, 0.25);
        }
        if (felt.includes("tumbang")) store.update(useKampung.getState().progress, "Lawan tumbang!");
      }
      const hit = strike(move, view.x, view.z, heading.current, power.awake && move === "gempur" ? 2 : 0, power.awake ? 1 : 0);
      if (hit.length) tiger.bursts.push({ x: view.x + Math.sin(heading.current) * 0.9, y: f.y + 0.6, z: view.z + Math.cos(heading.current) * 0.9, strength: 0.05 });
      if (hit.includes("dewasa")) {
        sound.playThud(2);
        if (useKampung.getState().misbehaved()) {
          [view.x, view.z] = SPAWN;
          setDown();
        }
      } else if (hit.includes("anak") || hit.includes("lansia")) {
        store.update(store.progress, "Mereka menghindar. Jangan ganggu anak-anak dan orang tua.");
      }
    };
    if (stepped.struck) land(stepped.struck);
    if (store.trouble.level && !store.panel) useKampung.setState({ trouble: cool(useKampung.getState().trouble, delta) });

    const sprinting = !view.riding && !f.airborne && moving && (view.run || Boolean(has("ShiftLeft", "ShiftRight"))) && (view.stamina > 0.02 || power.awake);
    // The tiger tires much less than a child; awake, not at all.
    view.stamina = Math.max(0, Math.min(1, view.stamina + delta * (sprinting ? (power.awake ? 0.1 : -0.07) : 0.22)));
    // The longer the sprint holds, the faster it grows; it survives a hop or a short flight.
    power.sprint = sprinting ? Math.min(3, power.sprint + delta) : f.airborne && shift ? power.sprint : Math.max(0, power.sprint - delta * 4);
    // A light touch on the stick walks; so does holding C.
    const stick = Math.hypot(controls.joystick.x, controls.joystick.y);
    const strolling = Boolean(has("KeyC")) || (stick > 0.15 && stick < 0.6);
    // Mud in the rice fields slows the feet, unless jumping over it.
    const mud = !f.airborne && inSawah(view.x, view.z) ? (view.riding ? 0.45 : 0.65) : 1;

    if (power.wall) {
      // The wall run has already moved the body.
    } else if (power.dodge && !view.riding) {
      const pace = 9 * delta;
      [view.x, view.z] = move([view.x, view.z], [view.x + Math.sin(power.dodge.way) * pace, view.z + Math.cos(power.dodge.way) * pace], 0.35, f.y);
      speed.current = 0;
    } else if (f.airborne) {
      if (!store.panel) {
        const gliding = f.gliding;
        const slammed = f.slam;
        const next = fly(flyer(), { side: busy ? 0 : side, ahead: busy ? 0 : ahead, glide: !busy && (view.glide || Boolean(has("ShiftLeft", "ShiftRight"))), yaw: view.yaw, boost }, delta);
        settle(next.flyer);
        if (f.gliding && !gliding) sound.playWind(1);
        // The camera comes round behind a flight, unless it is being turned by hand.
        if (f.power && speed.current > 6 && state.clock.elapsedTime - view.draggedAt > 0.9) {
          view.yaw += Math.atan2(Math.sin(heading.current - view.yaw), Math.cos(heading.current - view.yaw)) * Math.min(1, delta * (f.gliding ? 2 : 1));
        }
        if (next.landed !== null) {
          if (stranded(view.x, view.z, f.y) || (deckY(view.x, view.z) === null && PONDS.some((p) => Math.abs(view.x - p.x) < p.w / 2 && Math.abs(view.z - p.z) < p.d / 2))) {
            [view.x, view.z] = power.safe;
            setDown();
            store.update(store.progress, "Tidak bisa berpijak di sana. Kembali ke tempat lompatan.");
          } else if (slammed) {
            // The blow itself: a ring of force, everything near thrown back.
            tiger.bursts.push({ x: view.x, y: f.y, z: view.z, strength: power.awake ? 1.6 : 1.1 });
            sound.playThud(3);
            sound.playTins();
            power.landing = 0.5;
            power.dip = 1;
            speed.current = 0;
            PASSER.value.z = 1.6;
            fight = { ...CALM, move: "gempur", t: 0.05 };
            motion.current.fight = fight;
            land("gempur");
          } else if (next.landed > 8) {
            const hard = next.landed > FLIGHT.hard;
            tiger.bursts.push({ x: view.x, y: f.y, z: view.z, strength: Math.min(1, next.landed / 34) });
            sound.playThud(hard ? 3 : 1);
            power.landing = hard ? 0.5 : 0.18;
            power.dip = Math.min(1, next.landed / 30);
            if (hard) speed.current *= shift ? 0.6 : 0.25;
            if (hard) PASSER.value.z = 1;
          }
        }
      }
    } else if (vehicle && view.vehicle !== "sepeda") {
      // Motorbike and car are steered, not pointed.
      const next = drive(vehicle, speed.current, heading.current, busy ? 0 : THREE.MathUtils.clamp(ahead, -1, 1) * mud, busy ? 0 : THREE.MathUtils.clamp(side, -1, 1), delta);
      speed.current = next.speed;
      heading.current = next.heading;
      if (speed.current > 1 && state.clock.elapsedTime - view.draggedAt > 1.2) {
        view.yaw += Math.atan2(Math.sin(heading.current - view.yaw), Math.cos(heading.current - view.yaw)) * Math.min(1, delta * 3);
      }
      t.engine -= delta;
      if (t.engine < 0) {
        t.engine = 0.1;
        sound.playEngine(Math.abs(speed.current), view.vehicle === "mobil");
      }
    } else {
      // Pulling back on a bicycle brakes it rather than turning it round.
      const braking = view.riding && ahead < -0.3 && Math.abs(side) < 0.6;
      let goal = heading.current;
      if (moving && !braking) {
        const [fx, fz] = [Math.sin(view.yaw), Math.cos(view.yaw)];
        goal = Math.atan2(fx * ahead - fz * side, fz * ahead + fx * side);
        // A bicycle turns in an arc; feet turn quickly.
        heading.current += Math.atan2(Math.sin(goal - heading.current), Math.cos(goal - heading.current)) * (1 - Math.exp(-(view.riding ? 4 : speed.current > 11 ? 5 : 12) * delta));
        // The camera drifts round behind when going forwards.
        if (ahead > 0.3 && state.clock.elapsedTime - view.draggedAt > 1.5) {
          view.yaw += Math.atan2(Math.sin(goal - view.yaw), Math.cos(goal - view.yaw)) * delta * (view.riding ? 1.5 : 0.8);
        }
      }
      const flat = power.awake ? SUPER_AWAKE : SUPER;
      const top = view.riding ? VEHICLES.sepeda.top : sprinting ? SPRINT + (flat - SPRINT) * THREE.MathUtils.smoothstep(power.sprint, 0.5, 2.2) : strolling ? WALK * 0.7 : RUN;
      // A blow plants the feet.
      // Gathering for a leap slows the feet; a hard landing all but stops them.
      const planted = power.landing > 0.2 ? 0.1 : guarding ? 0.25 : motion.current.fight.move || (power.held ?? 0) > FLIGHT.tap ? 0.25 : 1;
      const wish = moving && !braking ? top * (strolling ? 1 : push) * mud * planted : 0;
      // Gathering speed and losing it both take a moment.
      // Above a child's pace it takes longer to gather and to shed.
      const rate = view.riding ? (braking ? 4.5 : wish > speed.current ? 1.6 : 0.9) : wish > speed.current ? (speed.current > RUN ? 2.5 : 7) : speed.current > SPRINT ? 3.5 : 11;
      speed.current = THREE.MathUtils.damp(speed.current, wish, rate, delta);
    }
    if (!f.airborne && Math.abs(speed.current) > 0.05) {
      const way = heading.current;
      const from = [view.x, view.z] as const;
      const radius = vehicle ? vehicle.radius : 0.35;
      const [fx, fz] = [Math.sin(way), Math.cos(way)];
      // On foot a roof or a low wall below the feet is no obstacle.
      // In short steps at speed, so that no fence is run through.
      const strides = vehicle ? 1 : Math.max(1, Math.ceil((Math.abs(speed.current) * delta) / 0.3));
      for (let i = 0; i < strides; i++) {
        [view.x, view.z] = move([view.x, view.z], [view.x + (fx * speed.current * delta) / strides, view.z + (fz * speed.current * delta) / strides], radius, vehicle ? undefined : f.y);
      }
      // A long vehicle also stops at its nose and tail.
      if (vehicle?.reach) {
        const end = vehicle.reach * Math.sign(speed.current);
        const tip: [number, number] = [view.x + fx * end, view.z + fz * end];
        const [cx, cz] = resolve(tip[0], tip[1], radius * 0.8);
        [view.x, view.z] = resolve(view.x + cx - tip[0], view.z + cz - tip[1], radius);
      }
      if (view.riding && view.vehicle === "mobil" && inGang(view.x, view.z) && !inGang(from[0], from[1])) {
        [view.x, view.z] = from;
        speed.current = 0;
        if (state.clock.elapsedTime - t.warned > 3) {
          t.warned = state.clock.elapsedTime;
          store.update(store.progress, "Gang terlalu sempit untuk mobil. Jalan kaki atau naik motor.");
        }
      }
      // Running into something takes the speed off.
      if (Math.hypot(view.x - from[0], view.z - from[1]) < Math.abs(speed.current) * delta * 0.3) speed.current *= vehicle ? 0.3 : 0.6;
    }
    if (!f.airborne) {
      const under = view.riding ? groundY(view.x, view.z) : surfaceAt(view.x, view.z, f.y);
      // Off the edge of a roof or a ledge.
      if (!view.riding && f.y - under > 0.6) Object.assign(f, { airborne: true, power: f.y - under > 2.5, vy: 0 });
      else f.y = under;
    }
    const low = groundY(view.x, view.z);
    const lift = f.y - low;

    // A dash strikes whoever it passes through, once.
    if ((f.dash ?? 0) <= 0) power.dashHit = false;
    else if (!power.dashHit && lift <= 2.5 && arena.strike("udara", view.x, view.z, heading.current, power.awake ? 1 : 0).length) {
      power.dashHit = true;
      power.dip = 0.3;
      sound.playThud(2);
    }
    power.hurtAgo += delta;
    if (power.hurtAgo > 5) power.hp = Math.min(100, power.hp + 8 * delta);
    if (!busy && !store.panel) {
      // Out of reach in the mosque yard, in the saddle, sitting, or well overhead.
      const hidden = sacred(view.x, view.z) || view.riding || view.sitting || lift > 2.5;
      for (const foe of arena.foes) {
        const damage = tickFoe(foe, [view.x, view.z], hidden, delta, (a, b, radius) => move([a[0], a[1]], [b[0], b[1]], radius));
        if (!damage) continue;
        const how = defend(power.guardFor, power.dodge !== null);
        if (how === "counter") {
          stagger(foe);
          motion.current.fight = CALM;
          tiger.bursts.push({ x: view.x, y: f.y + 0.6, z: view.z, strength: 0.2 });
          sound.playTins();
          store.update(useKampung.getState().progress, `Counter! ${FOES[foe.kind].name} goyah, serang sekarang.`);
        } else if (how === "tangkis") sound.playThud(1);
        else if (how === "kena") {
          sound.playThud(2);
          power.dip = Math.max(power.dip, 0.55);
        }
        const lost = taken(damage, how);
        if (lost) {
          power.hp -= lost;
          power.hurtAgo = 0;
        }
      }
      if (power.hp <= 0) {
        [view.x, view.z] = SPAWN;
        setDown();
        power.hp = 100;
        arena.reset();
        store.update(useKampung.getState().progress, "Kamu tumbang. Warga membawamu kembali ke kampung.");
      }
    }
    view.hp = Math.round(power.hp);
    const close = arena.nearest(view.x, view.z);
    view.foe = close && close.d < 20 ? FOES[close.foe.kind].name : null;
    view.prey = close ? [close.foe.x, close.foe.z] : null;
    // Dust from flying feet, and the plants bowing as they are passed.
    power.puff -= delta;
    if (!f.airborne && !view.riding && speed.current > 11 && power.puff <= 0) {
      power.puff = 0.12;
      tiger.bursts.push({ x: view.x - Math.sin(heading.current) * 0.6, y: f.y, z: view.z - Math.cos(heading.current) * 0.6, strength: -0.3 });
    }
    const rush = lift < 4 && speed.current > 7 ? Math.min(1, (speed.current - 7) / 12) : 0;
    PASSER.value.set(view.x, view.z, Math.max(rush, PASSER.value.z * Math.exp(-3 * delta)), PASSER.value.z > 1 ? 9 : 5);
    if (!f.airborne && lift < 0.5 && walkable(view.x, view.z)) power.safe = [view.x, view.z];
    if (!f.airborne) view.glide = false;
    view.lift = lift;
    view.gliding = f.gliding;
    view.charge = power.held !== null ? Math.max(0, Math.min(1, (power.held - FLIGHT.tap) / FLIGHT.charge)) : 0;
    view.tiger = power.awake;
    view.energy = power.energy;
    view.heading = heading.current;
    // Those in the street need not get out of the way of someone high overhead.
    view.speed = lift > 2 ? 0 : Math.abs(speed.current);
    if (view.horn) {
      view.horn = false;
      if (view.riding) {
        if (view.vehicle === "sepeda") sound.playBell();
        else sound.playHorn();
      }
    }

    motion.current.mode = view.riding
      ? view.vehicle === "sepeda" ? "ride" : "drive"
      : view.sitting ? "sit"
      : power.wall ? "wall"
      : f.airborne ? (f.slam ? "slam" : (f.dash ?? 0) > 0 ? "dash" : f.gliding ? "glide" : f.power && f.vy > 6 && power.since < 1 ? "leap" : "air")
      : power.dodge ? "elak"
      : guarding ? "guard"
      : view.charge > 0 ? "charge"
      : power.landing > 0 ? "land"
      : speed.current > 0.3 ? "move" : "idle";
    motion.current.roll = f.roll;
    motion.current.charge = view.charge;
    tiger.aura = power.awake;
    tiger.glow = THREE.MathUtils.damp(tiger.glow, power.awake || power.wall || motion.current.fight.move?.startsWith("cakar") || motion.current.fight.move === "terkam" || view.charge > 0 || (f.airborne && f.power) || power.landing > 0 ? 1 : 0, 10, delta);
    tiger.charge = view.charge;
    tiger.trail = (f.airborne && f.power && (f.gliding || f.vy > 8 || f.slam || (f.dash ?? 0) > 0)) || (!view.riding && speed.current > 14);
    tiger.at.set(view.x, f.y, view.z);
    motion.current.speed = power.wall ? 12 : Math.abs(speed.current);
    if (view.sitting) {
      player.current?.position.set(BENCH[0], groundY(BENCH[0], BENCH[1]), BENCH[1]);
      if (player.current) player.current.rotation.y = LAPAU[4];
    } else {
      player.current?.position.set(view.x, f.y, view.z);
      if (player.current) player.current.rotation.y = heading.current;
    }
    // Inside the car the driver is out of sight.
    if (player.current) player.current.visible = !(view.riding && view.vehicle === "mobil");
    if (shade.current) {
      shade.current.visible = !shadows || lift > 0.05;
      shade.current.position.set(view.x, surfaceAt(view.x, view.z, f.y) + 0.15, view.z);
    }
    const wheels = bike.current;
    if (wheels) {
      wheels.position.set(view.bike[0], groundY(view.bike[0], view.bike[1]) + 0.08, view.bike[1]);
      if (view.riding && view.vehicle === "sepeda") wheels.rotation.y = heading.current;
    }
    for (const kind of MOTORED) {
      const group = motored.current[kind];
      if (!group) continue;
      const driven = view.riding && view.vehicle === kind;
      const [vx, vz, turn] = driven ? [view.x, view.z, heading.current] : view.parked[kind];
      group.position.set(vx, groundY(vx, vz) + 0.08, vz);
      group.rotation.y = turn;
      // The first child is the body; the rest are wheels.
      if (driven) for (let i = 1; i < group.children.length; i++) group.children[i].rotation.x += (speed.current * delta) / WHEELS[kind].radius;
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
    const change = lift > 3 ? { progress: store.progress } : tick(store.progress, [view.x, view.z], view.riding && view.vehicle === "sepeda", view.dog);
    if (change.progress !== store.progress) {
      store.apply(change);
      if (change.caught) {
        if (view.riding && view.vehicle === "sepeda") view.bike = [view.x, view.z];
        view.riding = false;
        speed.current = 0;
        [view.x, view.z] = CHECKPOINT;
        setDown();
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
    if (lift > 1.2 || f.airborne) near = null;
    if (near !== store.near) store.setNear(near);

    t.zones += delta;
    if (t.zones > 0.4) {
      t.zones = 0;
      for (const { key } of world) zones.current[key] = zoneOf(key, view.x, view.z, zones.current[key]);
    }
    t.save += delta;
    if (t.save > 2 && !f.airborne && !power.wall) {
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
    // High up and gliding the camera draws back, to show the land ahead.
    const high = THREE.MathUtils.smoothstep(lift, 1.5, 12);
    const boom = ((portrait ? 7.6 : 5.6) + (view.riding ? VEHICLES[view.vehicle].boom : 0) + high * 2.5 + (f.gliding ? 1.5 : 0) + (view.riding ? 0 : THREE.MathUtils.smoothstep(speed.current, 9, 24) * 1.6)) * view.zoom;
    /** Above the houses there is nothing to get round. */
    const aloft = lift > 2.2;
    const floor = f.y - lift;
    // It follows part of a hop, and all but a little of a real climb.
    const follow = lift < 1.5 ? lift * 0.4 : lift - 0.9;
    const full = boom * Math.cos(view.pitch);
    /** How far back the camera can go that way before meeting a wall or its eaves. */
    const clear = (yaw: number) => {
      let r = 0.4;
      while (r < full && !blocksView(view.x - Math.sin(yaw) * (r + 0.4), view.z - Math.cos(yaw) * (r + 0.4), 0.55)) r += 0.4;
      return Math.min(r, full);
    };
    const sheltered = !aloft && underCanopy(view.x, view.z);
    let free = aloft ? full : sheltered ? Math.min(full, 2.4) : clear(view.yaw);
    // Standing with a wall at the back, it swings round to the open side by itself.
    if (free < 3 && !aloft && !sheltered && !moving && !view.sitting && state.clock.elapsedTime - view.draggedAt > 1.2) {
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
    // Squeezed between two walls, stay close over the player's head, under the eaves.
    const squeezed = !sheltered && free < 1.6;
    const [fx, fz] = [Math.sin(view.yaw), Math.cos(view.yaw)];
    const reach = squeezed ? Math.max(0.3, free - 0.2) : Math.max(1.1, free);
    distance.current = THREE.MathUtils.damp(distance.current, reach, reach < distance.current ? 14 : 3, delta);
    const back = distance.current;
    const [ex, ez] = [view.x - fx * back, view.z - fz * back];
    // Near the gorge the camera climbs, so the drop can be seen.
    const onBridge = deckY(view.x, view.z) !== null;
    const rim = view.x < -90 && !onBridge ? Math.max(0, 1 - nearestOn(CLIFF, view.x, view.z).d / 40) : 0;
    // Pushed in by a wall it stays low, under the eaves, and looks at the player.
    const open = Math.min(1, back / full);
    let ey = floor + (squeezed ? 2.45 : 1.9 + (boom * Math.sin(view.pitch) - 0.4) * open * open) + rim * 7 + follow;
    // A bank halfway must not cut the line of sight.
    if (!onBridge) ey = Math.max(ey, groundY(ex, ez) + 1.5, 2 * (groundY((view.x + ex) / 2, (view.z + ez) / 2) + 0.8) - floor - 0.9);
    // Nor may the camera end up inside a roof the player is above.
    if (aloft) ey = Math.max(ey, surfaceAt(ex, ez, f.y + 4) + 1);
    // One dip on landing, dying away at once; no shaking.
    power.dip *= Math.exp(-7 * delta);
    ey -= power.dip * 0.55;
    eye.current.set(ex, ey, ez);
    if (lens.position.distanceTo(eye.current) > 30) lens.position.copy(eye.current);
    else lens.position.lerp(eye.current, 1 - Math.exp(-(f.airborne ? 20 : 12) * delta));
    const beyond = (squeezed ? 0.55 : 3.5 * open * open) + rim * 6 + (f.gliding ? 7 : 0);
    // Gliding it looks a little down, at what is coming.
    lens.lookAt(view.x + fx * beyond, floor + 1.2 - rim * 6 + follow - (f.gliding ? 1.4 : 0) - power.dip * 0.3, view.z + fz * beyond);
    if (process.env.NODE_ENV !== "production" && view.drone) {
      lens.position.set(view.x, floor + view.drone, view.z + view.drone * 0.02);
      lens.lookAt(view.x, floor, view.z);
    }
    if (process.env.NODE_ENV !== "production" && view.photo) {
      const { x, z, heading, pitch } = view.photo;
      const [h, p] = [(heading * Math.PI) / 180, (pitch * Math.PI) / 180];
      lens.position.set(x, groundY(x, z) + 2.5, z);
      lens.lookAt(x + Math.sin(h) * 10, groundY(x, z) + 2.5 + Math.tan(p) * 10, z - Math.cos(h) * 10);
    }
    // The sky picture made for the marbles is far too strong for these walls.
    state.scene.environmentIntensity = 0.2;
    state.scene.fog?.color.copy(HAZE);
    if (state.scene.background instanceof THREE.Color) state.scene.background.copy(HAZE);
    // The view widens with speed.
    const fov = process.env.NODE_ENV !== "production" && view.photo ? 60 : THREE.MathUtils.damp(lens.fov, (portrait ? 68 : 56) + Math.min(10, Math.max(0, Math.abs(speed.current) - 5) * 2.2), 5, delta);
    if (Math.abs(lens.fov - fov) > 0.02) {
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
      const [i, j] = square.key.split(",").map(Number);
      const grown = quality !== "low" && zone !== null && Math.hypot(Math.max(i * CHUNK - view.x, 0, view.x - (i + 1) * CHUNK), Math.max(j * CHUNK - view.z, 0, view.z - (j + 1) * CHUNK)) < DETAIL;
      signature += zone ? (grown ? "g" : zone[0]) : "-";
      return zone && { zone, grown };
    });
    if (signature !== shown.current) {
      shown.current = signature;
      const low = quality === "low";
      for (const kind of KINDS) {
        const wanted = world.filter((_, i) => {
          const at = seen[i];
          if (!at) return false;
          const { zone, grown } = at;
          if (!FEATURES.modern && MODERN_PIECES.includes(kind)) return false;
          if (GROWN.includes(kind)) return grown;
          if (grown && CARDED.includes(kind)) return false;
          if (kind === "house") return zone === "far";
          if (FITTINGS.includes(kind)) return zone === "near";
          if (TRIMMINGS.includes(kind)) return zone === "near" && !low;
          if (low && (kind === "tree" || kind === "fruit" || kind === "banana" || kind === "cable" || kind === "leaves")) return zone === "near";
          if (kind === "tree" || kind === "palm" || kind === "leaves") return zone !== "far" || quality === "high";
          return zone !== "far";
        });
        fill(pools[kind], wanted.map((square) => square.packed[kind]));
      }
    }
  });

  return (
    <group>
      <Sky haze={HAZE} />
      <Water geometry={assets.view.water} />
      {!FEATURES.ancient && <HeroHouses materials={{ plaster: assets.plaster, sheet: assets.sheet, wood: assets.boards, glass: assets.glass }} />}
      {!FEATURES.modern && <Mist count={quality === "low" ? 26 : 60} />}
      {quality !== "low" && <Drift count={quality === "high" ? 520 : 220} />}
      {quality === "high" && <Finish />}
      <Evening shadows={shadows} size={quality === "high" ? 1536 : 1024} />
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
      <TigerFx />
      <Foes />
      <Waypoint />

      <mesh ref={dog} geometry={assets.dog} material={assets.material} castShadow />
      <mesh ref={bike} geometry={assets.bike} material={assets.material} rotation-y={0.6} castShadow />
      {RIDES.map((kind) => (
        <group key={kind} ref={(node) => void (motored.current[kind] = node)}>
          <mesh geometry={assets[kind]} material={assets.material} castShadow />
          {WHEELS[kind].at.map(([x, y, z], i) => (
            <mesh key={i} geometry={assets.wheels[kind]} material={assets.material} position={[x, y, z]} />
          ))}
        </group>
      ))}
      <Targets material={assets.material} />
      {/* The safe yard, shown while the dog is after you. */}
      <SafeRing />

      <mesh ref={shade} geometry={assets.patch} material={assets.patchMaterial} />
      <group ref={player}>
        <mesh geometry={assets.ghost} material={assets.ghostMaterial} renderOrder={1} />
        <group scale={KID_SCALE}>
          {heroModel.url ? (
            <Suspense fallback={<Walker parts={parts} material={skin} motion={motion} />}>
              <HeroModel url={heroModel.url} height={heroModel.height} turn={heroModel.turn} motion={motion} />
            </Suspense>
          ) : (
            <Walker parts={parts} material={skin} motion={motion} />
          )}
        </group>
      </group>
    </group>
  );
}
