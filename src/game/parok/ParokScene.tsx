"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { DEFAULT_LOOK } from "@/config/character";
import { KOLOK_COLORS, PAROK, type KolokColor } from "@/config/parok";
import { Kid, type Motion } from "@/game/characters/Kid";
import { radialTexture } from "@/game/environment/textures";
import { playCardFall, playCardHit, playRelease, playScore, setScrape } from "@/lib/audio";
import { botThrow } from "@/shared/parok/bot";
import type { Card } from "@/shared/parok/cards";
import type { Throw } from "@/shared/parok/physics";
import { LINE, parokWinners, thrower, throwOrigin, waitingSpot } from "@/shared/parok/match";
import { STEP, ThrowSim } from "@/shared/parok/physics";
import { parokAim, useParok } from "@/store/parok";
import { cardAtlas, cardGeometry } from "./cardArt";
import { kolokGeometry } from "./kolok";
import { ARM, BODY_TURN, GRIP_REACH, KID_SCALE, LEAN, nameTexture, STANCE } from "./thrower";

const PUFFS = 48;
const CLAIM_SECONDS = 0.9;
/** From the top of the wind-up to letting go. */
const SWING_SECONDS = 0.16;
/** A friend looks, then draws back, before letting go. */
const BOT_LOOK_SECONDS = 1;
const BOT_PULL_SECONDS = 0.7;
/** Tall piles are drawn flatter, so a big stake does not become a tower. */
const PILE_HEIGHT = 0.18;
const UP = new THREE.Vector3(0, 1, 0);
const KOLOKS = Object.keys(KOLOK_COLORS) as KolokColor[];

/** A name floating over a child's head. */
function NameTag({ name, active }: { name: string; active: boolean }) {
  const texture = useMemo(() => nameTexture(name, active), [name, active]);
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <sprite position-y={1.36} scale={[0.6, 0.15, 1]}>
      <spriteMaterial map={texture} transparent depthWrite={false} />
    </sprite>
  );
}

interface Puff {
  x: number;
  z: number;
  age: number;
  size: number;
  /** Opacity at birth. */
  strength: number;
}

/** The marked square, scratched into the dirt. */
function Box() {
  const { halfX, halfZ } = PAROK.box;
  const line = 0.022;
  return (
    <group position-y={0.02}>
      {[
        [0, halfZ - line / 2, halfX * 2, line],
        [0, -halfZ + line / 2, halfX * 2, line],
        [halfX - line / 2, 0, line, halfZ * 2],
        [-halfX + line / 2, 0, line, halfZ * 2],
      ].map(([x, z, w, d], i) => (
        <mesh key={i} position={[x, 0, z]} rotation-x={-Math.PI / 2}>
          <planeGeometry args={[w, d]} />
          <meshBasicMaterial color="#5a3518" />
        </mesh>
      ))}
    </group>
  );
}

export default function ParokScene() {
  const match = useParok((s) => s.match);
  const seats = useParok((s) => s.seats);

  const assets = useMemo(
    () => ({
      cards: Array.from({ length: 6 }, (_, i) => cardGeometry(i)),
      atlas: cardAtlas(),
      kolok: Object.fromEntries(KOLOKS.map((id) => [id, kolokGeometry(id)])) as Record<KolokColor, THREE.BufferGeometry>,
      dust: radialTexture("rgba(244,222,186,0.9)", "rgba(244,222,186,0)", 0.15),
    }),
    [],
  );
  useEffect(
    () => () => {
      assets.cards.forEach((g) => g.dispose());
      Object.values(assets.kolok).forEach((g) => g.dispose());
      assets.atlas.dispose();
      assets.dust.dispose();
    },
    [assets],
  );
  const cardMaterial = useMemo(() => new THREE.MeshLambertMaterial({ map: assets.atlas }), [assets]);
  useEffect(() => () => cardMaterial.dispose(), [cardMaterial]);

  const sim = useRef<ThrowSim | null>(null);
  const accumulator = useRef(0);
  const botWait = useRef(0);
  const cardMeshes = useRef(new Map<number, THREE.Mesh>());
  const koloks = useRef(new Map<number, THREE.Mesh>());
  const puffs = useRef<Puff[]>(Array.from({ length: PUFFS }, () => ({ x: 0, z: 0, age: 9, size: 0, strength: 0 })));
  const puffMeshes = useRef<(THREE.Sprite | null)[]>([]);
  const nextPuff = useRef(0);
  const arrow = useRef<THREE.Group>(null);
  const grip = useRef<THREE.Group>(null);
  const pose = useRef({ swing: ARM.ready, spread: ARM.spread });
  /** The arm in motion: drawing back (friends) or swinging forward to let go. */
  const windup = useRef<{ shot: Throw; t: number; from: number; pulling: boolean } | null>(null);
  const stance = useRef<THREE.Group>(null);
  const goal = useRef(new THREE.Vector3(0, 4.4, 10.5));
  const lookGoal = useRef(new THREE.Vector3(0, 0, 3.45));
  const lookAt = useRef(new THREE.Vector3(0, 0, 3.45));
  const motion0 = useRef<Motion>("idle");
  const motion1 = useRef<Motion>("idle");
  const motion2 = useRef<Motion>("idle");
  const motion3 = useRef<Motion>("idle");
  const motion4 = useRef<Motion>("idle");
  /** Cards just won, lifting off towards their new owner from where they lay. */
  const flight = useRef<{ cards: Card[]; t: number; x: number; z: number; from: Map<number, THREE.Vector3> } | null>(null);
  const won = useParok((s) => s.won);
  const trail = useRef(0);
  const fallQuiet = useRef(0);
  const eye = useRef(new THREE.Vector3(0, 4.4, 10.5));
  const spotOn = useRef(new THREE.Vector3());
  /** The camera's swing round the box as the throwing side changes. */
  const around = useRef(0);

  useEffect(
    () => () => {
      sim.current = null;
      windup.current = null;
      setScrape(-1);
    },
    [],
  );

  const current = match && !match.over ? thrower(match) : -1;
  const origin = match && !match.over ? throwOrigin(match) : LINE;
  const lookOf = (i: number) => seats[i]?.look ?? DEFAULT_LOOK;
  const colorOf = (i: number): KolokColor => seats[i]?.kolok ?? "merah";
  /** Where those waiting stand: across to the other side for the second throws. */
  const leg = match && !match.over ? match.leg : 0;
  const spot = (i: number): [number, number, number] => {
    const [x, z] = waitingSpot(leg, i);
    return [x, 0, z];
  };

  const addPuff = (x: number, z: number, size: number, strength: number) => {
    const p = puffs.current[nextPuff.current++ % PUFFS];
    Object.assign(p, { x: x + (Math.random() - 0.5) * 0.12, z: z + (Math.random() - 0.5) * 0.12, age: 0, size, strength });
  };

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const { match, phase, paused, tutorialSeen } = useParok.getState();
    const { watching } = useParok.getState();
    // Waits while the player, just knocked out, decides whether to watch.
    const frozen = paused || !tutorialSeen || Boolean(match?.players[0].out && !watching);

    if (!match || match.over) {
      // Ended or left while something was still moving.
      sim.current = null;
      windup.current = null;
    }

    if (match && !match.over && phase === "aim" && !frozen && !sim.current) {
      const who = thrower(match);
      if (match.players[who].bot) {
        botWait.current += delta;
        const plan = windup.current;
        if (!plan) {
          if (botWait.current > BOT_LOOK_SECONDS) windup.current = { shot: botThrow(match.ground, Math.random, throwOrigin(match)), t: 0, from: ARM.ready, pulling: true };
        } else {
          plan.t += delta;
          if (plan.t >= BOT_PULL_SECONDS) {
            windup.current = { shot: plan.shot, t: 0, from: pose.current.swing, pulling: false };
            useParok.getState().rolling();
          }
        }
      } else if (parokAim.request) {
        windup.current = { shot: parokAim.request, t: 0, from: THREE.MathUtils.lerp(ARM.ready, ARM.back, parokAim.request.power), pulling: false };
        parokAim.request = null;
        useParok.getState().rolling();
      }
    }

    // The swing: the shard leaves the hand at its end, and only then starts to fly.
    const move = windup.current;
    if (move && !move.pulling && !sim.current && !frozen) {
      move.t += delta;
      if (move.t >= SWING_SECONDS && match) {
        botWait.current = 0;
        const lying = match.players.flatMap((p, i) => (i !== thrower(match) && p.kolok && !p.out ? [{ owner: i, ...p.kolok }] : []));
        sim.current = new ThrowSim(match.ground, move.shot, Math.floor(Math.random() * 1e9), throwOrigin(match), lying);
        accumulator.current = 0;
        playRelease(move.shot.power);
      }
    }

    const running = sim.current;
    fallQuiet.current -= delta;
    if (running && !frozen) {
      accumulator.current += delta;
      while (accumulator.current >= STEP && !running.done) {
        accumulator.current -= STEP;
        const events = running.step();
        for (const puff of events.dust) addPuff(puff.x, puff.z, puff.big ? 0.6 : 0.3, puff.big ? 0.95 : 0.6);
        if (events.hit > 0) playCardHit(events.hit);
        if (events.landed && fallQuiet.current <= 0) {
          fallQuiet.current = 0.12;
          playCardFall();
        }
      }
      // Sliding on the dirt: a scraping sound and a thin trail.
      const k = running.kolok;
      const speed = Math.hypot(k.vx, k.vz);
      const sliding = k.y <= PAROK.kolok.halfThickness + 0.002 && speed > 0.5;
      setScrape(sliding ? speed / 7 : 0);
      trail.current -= delta;
      if (sliding && trail.current <= 0) {
        trail.current = 0.055;
        addPuff(k.x, k.z, 0.27, 0.75);
      }
      if (running.done && match) {
        sim.current = null;
        windup.current = null;
        setScrape(-1);
        useParok.getState().settle({ cards: running.cards, kolok: running.kolok, others: running.others });
        const claimed = useParok.getState().won;
        if (claimed.length) {
          const before = thrower(match);
          const away = before === 0 ? 0 : before % 2 ? 1 : -1;
          const { turn } = throwOrigin(match);
          const [ax, az] = [away * 1.6, 2.4];
          flight.current = { cards: claimed, t: 0, x: ax * Math.cos(turn) + az * Math.sin(turn), z: -ax * Math.sin(turn) + az * Math.cos(turn), from: new Map() };
          playScore();
        }
      }
    } else {
      setScrape(-1);
    }

    // Cards: from the throw while it runs, otherwise where they came to rest.
    const cards = sim.current?.cards ?? useParok.getState().match?.ground ?? [];
    const flat = Math.min(1, PILE_HEIGHT / Math.max(PILE_HEIGHT, cards.length * PAROK.card.thickness));
    for (const card of cards) {
      const mesh = cardMeshes.current.get(card.id);
      if (!mesh) continue;
      // A hair of its own for each card, so two lying level never flicker.
      const height = card.y * flat + 0.018 + (card.id % 16) * 0.0003;
      const turn = card.faceUp ? 0 : Math.PI;
      if (mesh.userData.placed) {
        // Heights and flips ease in; where it lies on the ground is exact.
        mesh.userData.y = THREE.MathUtils.damp(mesh.userData.y, height, 18, delta);
        mesh.userData.turn = THREE.MathUtils.damp(mesh.userData.turn, turn, 14, delta);
      } else {
        Object.assign(mesh.userData, { placed: true, y: height, turn });
      }
      // Lifted while turning over, so its edge stays out of the ground.
      mesh.position.set(card.x, mesh.userData.y + Math.abs(Math.sin(mesh.userData.turn)) * PAROK.card.halfH, card.z);
      mesh.rotation.set(mesh.userData.turn, card.angle, 0, "YXZ");
      mesh.scale.setScalar(1);
    }

    const flying = flight.current;
    if (flying) {
      if (!frozen) flying.t += delta / CLAIM_SECONDS;
      const t = Math.min(1, flying.t);
      for (const card of flying.cards) {
        const mesh = cardMeshes.current.get(card.id);
        if (!mesh) continue;
        let start = flying.from.get(card.id);
        if (!start) flying.from.set(card.id, (start = mesh.position.clone()));
        mesh.position.set(start.x + flying.x * t * t, start.y + t * 0.9, start.z + flying.z * t * t);
        mesh.scale.setScalar(1 - t * 0.35);
      }
      if (t >= 1) {
        flight.current = null;
        useParok.getState().clearWon();
      }
    }

    // Each player's kolok lies where it stopped; the moving one follows the throw.
    const now = useParok.getState().match;
    for (const [i, mesh] of koloks.current) {
      const player = now?.players[i];
      const moving = sim.current && now && i === thrower(now);
      if (moving) {
        const k = sim.current!.kolok;
        mesh.visible = true;
        mesh.position.set(k.x, k.y + 0.02, k.z);
        mesh.rotation.set(k.tilt, k.angle + Math.PI, k.tilt * 0.5);
      } else {
        // Knocked koloks move with the throw; the thrower's own is in the hand.
        const knocked = sim.current?.others.find((o) => o.owner === i);
        const at = knocked ?? player?.kolok;
        mesh.visible = Boolean(at) && !(now && !now.over && i === thrower(now));
        if (at) {
          mesh.position.set(at.x, PAROK.kolok.halfThickness + 0.02, at.z);
          mesh.rotation.set(0, at.angle + Math.PI, 0);
        }
      }
    }

    // The throwing arm follows the pull, swings through, and settles again.
    const human = Boolean(now && !now.over && !sim.current && !windup.current && !now.players[thrower(now)].bot);
    const arm = pose.current;
    const swing = windup.current;
    if (swing?.pulling) arm.swing = THREE.MathUtils.lerp(ARM.ready, ARM.back, swing.shot.power * Math.min(1, swing.t / BOT_PULL_SECONDS));
    else if (sim.current) arm.swing = THREE.MathUtils.damp(arm.swing, ARM.follow, 9, delta);
    else if (swing) arm.swing = THREE.MathUtils.lerp(swing.from, ARM.release, Math.min(1, swing.t / SWING_SECONDS));
    else if (human && parokAim.pulling) arm.swing = THREE.MathUtils.damp(arm.swing, THREE.MathUtils.lerp(ARM.ready, ARM.back, parokAim.power), 20, delta);
    else arm.swing = THREE.MathUtils.damp(arm.swing, ARM.ready, 8, delta);
    // The held shard is gone the moment the flying one appears, and stays level until then.
    if (grip.current) {
      grip.current.visible = Boolean(now && !now.over && !sim.current);
      grip.current.rotation.set(-(arm.swing + LEAN), BODY_TURN, ARM.spread, "ZYX");
    }
    const aim = swing?.shot.aim ?? parokAim.aim;
    if (stance.current) stance.current.rotation.y = Math.PI - BODY_TURN - aim + (now && !now.over ? throwOrigin(now).turn : 0);
    if (arrow.current) {
      arrow.current.visible = human && parokAim.pulling;
      arrow.current.rotation.y = -parokAim.aim;
      // Shows the way, not the whole path: judging the distance is the skill.
      arrow.current.scale.z = 0.5 + parokAim.power * 1.3;
    }

    // Dust
    puffs.current.forEach((p, i) => {
      const sprite = puffMeshes.current[i];
      if (!sprite) return;
      p.age += delta;
      const life = p.age / 0.55;
      sprite.visible = life < 1;
      if (!sprite.visible) return;
      const size = p.size * (0.4 + life);
      sprite.position.set(p.x, 0.07 + life * 0.1, p.z);
      sprite.scale.set(size, size * 0.6, 1);
      sprite.material.opacity = (1 - life) * p.strength;
    });

    [motion0, motion1, motion2, motion3, motion4].forEach((motion, i) => {
      const winner = now?.over && parokWinners(now).includes(i);
      motion.current = winner ? "cheer" : now && !now.over && i === thrower(now) ? "throw" : "idle";
    });

    // Camera: behind the thrower while aiming, closer to the box while cards fly.
    // Everything is measured in the thrower's own frame, then swung round.
    const portrait = state.size.width < state.size.height;
    const from = now && !now.over ? throwOrigin(now) : LINE;
    const reach = Math.max(2.5, Math.hypot(from.x, from.z));
    const near = sim.current && Math.hypot(sim.current.kolok.x, sim.current.kolok.z) < Math.min(2.4, reach - 1);
    if (near) {
      goal.current.set(0, portrait ? 5 : 3, portrait ? 5.4 : 3.6);
      lookGoal.current.set(0, 0, -0.1);
    } else {
      goal.current.set(0, portrait ? 7 : 4.4, reach + (portrait ? 6.5 : 4.5));
      lookGoal.current.set(0, 0, reach - (portrait ? 2.8 : 2.55));
    }
    const k = 1 - Math.exp(-3 * delta);
    // The short way round.
    const off = Math.atan2(Math.sin(from.turn - around.current), Math.cos(from.turn - around.current));
    around.current += off * (1 - Math.exp(-4 * delta));
    eye.current.lerp(goal.current, k);
    lookAt.current.lerp(lookGoal.current, k);
    state.camera.position.copy(eye.current).applyAxisAngle(UP, around.current);
    state.camera.lookAt(spotOn.current.copy(lookAt.current).applyAxisAngle(UP, around.current));
    const camera = state.camera as THREE.PerspectiveCamera;
    const fov = portrait ? 52 : 32;
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
  });

  const players = match?.players ?? [];
  // The same cards, by id, that a running throw is moving, plus those just claimed.
  const ground = match?.ground ?? [];
  const onGround = won.length ? [...ground, ...won.filter((w) => !ground.some((g) => g.id === w.id))] : ground;
  return (
    <group>
      <Box />
      {/* Each half of the ground has its own colour and sign. */}
      {[
        { name: "SISI 1", z: 1, color: "#e8541e" },
        { name: "SISI 2", z: -1, color: "#1f6fd0" },
      ].map((side) => (
        <group key={side.name}>
          <mesh position={[0, 0.006, side.z * 3.75]} rotation-x={-Math.PI / 2}>
            <planeGeometry args={[9, 6.3]} />
            <meshBasicMaterial color={side.color} transparent opacity={0.13} depthWrite={false} />
          </mesh>
          <mesh position={[0, 0.02, side.z * 0.6]} rotation-x={-Math.PI / 2}>
            <planeGeometry args={[9, 0.025]} />
            <meshBasicMaterial color={side.color} />
          </mesh>
          <group position={[-3.1 * side.z, -1.9, side.z * 1.4]} scale={1.6}>
            <NameTag name={side.name} active />
          </group>
        </group>
      ))}
      {/* The throwing line, for each cycle's first throws. */}
      <mesh position={[0, 0.02, PAROK.throwDistance + 0.22]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[1.8, 0.03]} />
        <meshBasicMaterial color="#e8541e" />
      </mesh>

      {onGround.map((card) => (
        <mesh
          key={card.id}
          geometry={assets.cards[card.design]}
          material={cardMaterial}
          receiveShadow
          ref={(mesh) => {
            if (!mesh) return;
            cardMeshes.current.set(card.id, mesh);
            return () => void cardMeshes.current.delete(card.id);
          }}
        />
      ))}
      {players.map((player, i) => {
        const active = i === current;
        const motion = [motion0, motion1, motion2, motion3, motion4][i];
        return (
          <group key={i}>
            <mesh
              geometry={assets.kolok[colorOf(i)]}
              castShadow
              visible={false}
              ref={(mesh) => {
                if (!mesh) return;
                koloks.current.set(i, mesh);
                return () => void koloks.current.delete(i);
              }}
            >
              <meshStandardMaterial vertexColors flatShading roughness={0.55} />
            </mesh>
            {!player.out && active && (
              <group ref={stance} position={[origin.x, 0, origin.z]} rotation-y={Math.PI - BODY_TURN + origin.turn}>
                <group position={STANCE}>
                  <mesh rotation-x={-Math.PI / 2} position-y={0.04 - STANCE[1]}>
                    <ringGeometry args={[0.36, 0.44, 32]} />
                    <meshBasicMaterial color="#ffb53d" />
                  </mesh>
                  <group scale={KID_SCALE}>
                    <Kid
                      look={lookOf(i)}
                      motion={motion}
                      arm={pose}
                      grip={
                        <group ref={grip}>
                          <mesh geometry={assets.kolok[colorOf(i)]} position-z={GRIP_REACH} scale={1 / KID_SCALE} castShadow>
                            <meshStandardMaterial vertexColors flatShading roughness={0.55} />
                          </mesh>
                          {/* Thumb on top of the flat edge, forefinger underneath. */}
                          {[0.062, -0.062].map((y) => (
                            <mesh key={y} position={[0, y, 0.04]} rotation-x={Math.PI / 2}>
                              <capsuleGeometry args={[0.028, 0.07, 3, 8]} />
                              <meshLambertMaterial color={lookOf(i).skin} />
                            </mesh>
                          ))}
                        </group>
                      }
                    />
                  </group>
                  <NameTag name={player.name} active />
                </group>
              </group>
            )}
            {!player.out && !active && (
              <group position={spot(i)}>
                <group rotation-y={leg ? 0 : Math.PI} scale={KID_SCALE}>
                  <Kid look={lookOf(i)} motion={motion} />
                </group>
                <NameTag name={player.name} active={false} />
              </group>
            )}
          </group>
        );
      })}

      <group position={[origin.x, 0, origin.z]} rotation-y={origin.turn}>
      <group ref={arrow} position={[0, 0.03, -0.3]} visible={false}>
        <mesh position-z={-0.5} rotation-x={-Math.PI / 2}>
          <planeGeometry args={[0.05, 1]} />
          <meshBasicMaterial color="#fff176" transparent opacity={0.85} depthWrite={false} />
        </mesh>
        <mesh position-z={-1.03} rotation-x={-Math.PI / 2} rotation-z={Math.PI / 2}>
          <circleGeometry args={[0.1, 3]} />
          <meshBasicMaterial color="#fff176" />
        </mesh>
      </group>
      </group>

      {Array.from({ length: PUFFS }, (_, i) => (
        <sprite key={i} visible={false} ref={(s) => void (puffMeshes.current[i] = s)}>
          <spriteMaterial map={assets.dust} transparent depthWrite={false} />
        </sprite>
      ))}
    </group>
  );
}
