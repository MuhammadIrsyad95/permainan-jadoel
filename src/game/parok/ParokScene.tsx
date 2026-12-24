"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { DEFAULT_LOOK } from "@/config/character";
import { PAROK, type KolokColor } from "@/config/parok";
import { Kid, type Motion } from "@/game/characters/Kid";
import { radialTexture } from "@/game/environment/textures";
import { playClack, playFlick, playScore } from "@/lib/audio";
import { botThrow } from "@/shared/parok/bot";
import type { Card } from "@/shared/parok/cards";
import type { Throw } from "@/shared/parok/physics";
import { parokWinners, thrower } from "@/shared/parok/match";
import { STEP, ThrowSim } from "@/shared/parok/physics";
import { parokAim, useParok } from "@/store/parok";
import { cardAtlas, cardGeometry } from "./cardArt";
import { kolokGeometry } from "./kolok";
import { ARM, BODY_TURN, GRIP_REACH, KID_SCALE, LEAN, nameTexture, STANCE } from "./thrower";

const PUFFS = 28;
const CLAIM_SECONDS = 0.9;
/** From the top of the wind-up to letting go. */
const SWING_SECONDS = 0.16;
/** A friend looks, then draws back, before letting go. */
const BOT_LOOK_SECONDS = 1;
const BOT_PULL_SECONDS = 0.7;
/** Tall piles are drawn flatter, so a big stake does not become a tower. */
const PILE_HEIGHT = 0.18;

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
      kolok: { merah: kolokGeometry("merah"), hijau: kolokGeometry("hijau") } satisfies Record<KolokColor, THREE.BufferGeometry>,
      dust: radialTexture("rgba(225,195,150,0.75)", "rgba(225,195,150,0)", 0.1),
    }),
    [],
  );
  useEffect(
    () => () => {
      assets.cards.forEach((g) => g.dispose());
      assets.kolok.merah.dispose();
      assets.kolok.hijau.dispose();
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
  const puffs = useRef<Puff[]>(Array.from({ length: PUFFS }, () => ({ x: 0, z: 0, age: 9, size: 0 })));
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
  /** Cards just won, lifting off towards their new owner. */
  const [flying, setFlying] = useState<{ cards: Card[]; side: number } | null>(null);
  const flyingGroup = useRef<THREE.Group>(null);
  const flyTime = useRef(0);

  useEffect(
    () => () => {
      sim.current = null;
      windup.current = null;
    },
    [],
  );

  const current = match && !match.over ? thrower(match) : -1;
  const lookOf = (i: number) => seats[i]?.look ?? DEFAULT_LOOK;
  const colorOf = (i: number): KolokColor => seats[i]?.kolok ?? "merah";
  /** Where those waiting stand, to the sides. */
  const spot = (i: number): [number, number, number] => {
    const side = i % 2 ? 1 : -1;
    const row = Math.floor(i / 2);
    return [side * (1.75 + row * 1.15), 0, PAROK.throwDistance - 1.7 - row];
  };

  const addPuff = (x: number, z: number, big: boolean) => {
    const p = puffs.current[nextPuff.current++ % PUFFS];
    Object.assign(p, { x: x + (Math.random() - 0.5) * 0.15, z: z + (Math.random() - 0.5) * 0.15, age: 0, size: big ? 0.6 : 0.3 });
  };

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const { match, phase, paused, tutorialSeen } = useParok.getState();
    const frozen = paused || !tutorialSeen;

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
          if (botWait.current > BOT_LOOK_SECONDS) windup.current = { shot: botThrow(match.ground, Math.random), t: 0, from: ARM.ready, pulling: true };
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
        sim.current = new ThrowSim(match.ground, move.shot, Math.floor(Math.random() * 1e9));
        accumulator.current = 0;
        playFlick(move.shot.power);
      }
    }

    const running = sim.current;
    if (running && !frozen) {
      accumulator.current += delta;
      while (accumulator.current >= STEP && !running.done) {
        accumulator.current -= STEP;
        const events = running.step();
        for (const puff of events.dust) addPuff(puff.x, puff.z, puff.big);
        if (events.hit > 0) playClack(events.hit);
      }
      if (running.done && match) {
        const before = thrower(match);
        sim.current = null;
        windup.current = null;
        useParok.getState().settle({ cards: running.cards, kolok: running.kolok });
        const kept = new Set(useParok.getState().match!.ground.map((c) => c.id));
        const won = running.cards.filter((c) => !kept.has(c.id));
        if (won.length) {
          flyTime.current = 0;
          setFlying({ cards: won, side: before === 0 ? 0 : before % 2 ? 1 : -1 });
          playScore();
        }
      }
    }

    // Cards: from the throw while it runs, otherwise where they came to rest.
    const cards = sim.current?.cards ?? useParok.getState().match?.ground ?? [];
    const flat = Math.min(1, PILE_HEIGHT / Math.max(PILE_HEIGHT, cards.length * PAROK.card.thickness));
    for (const card of cards) {
      const mesh = cardMeshes.current.get(card.id);
      if (!mesh) continue;
      mesh.position.set(card.x, card.y * flat + 0.018, card.z);
      mesh.rotation.set(card.faceUp ? 0 : Math.PI, card.angle, 0, "YXZ");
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
        mesh.visible = Boolean(player?.kolok) && !(now && !now.over && i === thrower(now));
        if (player?.kolok) {
          mesh.position.set(player.kolok.x, PAROK.kolok.halfThickness + 0.02, player.kolok.z);
          mesh.rotation.set(0, player.kolok.angle + Math.PI, 0);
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
    if (stance.current) stance.current.rotation.y = Math.PI - BODY_TURN - aim;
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
      const life = p.age / 0.6;
      sprite.visible = life < 1;
      if (!sprite.visible) return;
      const s = p.size * (0.4 + life);
      sprite.position.set(p.x, 0.08 + life * 0.12, p.z);
      sprite.scale.set(s, s * 0.6, 1);
      sprite.material.opacity = 1 - life;
    });

    const fly = flyingGroup.current;
    if (fly && flying) {
      flyTime.current += delta;
      const t = Math.min(1, flyTime.current / CLAIM_SECONDS);
      fly.position.set(flying.side * t * t * 1.6, t * 0.9, t * t * 2.4);
      fly.scale.setScalar(1 - t * 0.35);
      if (t >= 1) setFlying(null);
    }

    [motion0, motion1, motion2, motion3, motion4].forEach((motion, i) => {
      const winner = now?.over && parokWinners(now).includes(i);
      motion.current = winner ? "cheer" : now && !now.over && i === thrower(now) ? "throw" : "idle";
    });

    // Camera: behind the thrower while aiming, closer to the box while cards fly.
    const portrait = state.size.width < state.size.height;
    const near = sim.current && sim.current.kolok.z < 2.4;
    if (near) {
      goal.current.set(0, portrait ? 5 : 3, portrait ? 5.4 : 3.6);
      lookGoal.current.set(0, 0, -0.1);
    } else {
      goal.current.set(0, portrait ? 7 : 4.4, portrait ? 12.5 : 10.5);
      lookGoal.current.set(0, 0, portrait ? 3.2 : 3.45);
    }
    const k = 1 - Math.exp(-3 * delta);
    state.camera.position.lerp(goal.current, k);
    lookAt.current.lerp(lookGoal.current, k);
    state.camera.lookAt(lookAt.current);
    const camera = state.camera as THREE.PerspectiveCamera;
    const fov = portrait ? 52 : 32;
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
  });

  const players = match?.players ?? [];
  // The same cards, by id, that a running throw is moving.
  const onGround = match?.ground ?? [];
  return (
    <group>
      <Box />
      {/* The throwing line, four metres out. */}
      <mesh position={[0, 0.02, PAROK.throwDistance + 0.22]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[1.8, 0.03]} />
        <meshBasicMaterial color="#fff6df" />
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
      {flying && (
        <group ref={flyingGroup}>
          {flying.cards.map((card) => (
            <mesh key={card.id} geometry={assets.cards[card.design]} material={cardMaterial} position={[card.x, card.y + 0.02, card.z]} rotation={[0, card.angle, 0]} />
          ))}
        </group>
      )}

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
              <group ref={stance} position={[PAROK.release.x, 0, PAROK.throwDistance]} rotation-y={Math.PI - BODY_TURN}>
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
                <group rotation-y={Math.PI} scale={KID_SCALE}>
                  <Kid look={lookOf(i)} motion={motion} />
                </group>
                <NameTag name={player.name} active={false} />
              </group>
            )}
          </group>
        );
      })}

      <group ref={arrow} position={[PAROK.release.x, 0.03, PAROK.throwDistance - 0.3]} visible={false}>
        <mesh position-z={-0.5} rotation-x={-Math.PI / 2}>
          <planeGeometry args={[0.05, 1]} />
          <meshBasicMaterial color="#fff176" transparent opacity={0.85} depthWrite={false} />
        </mesh>
        <mesh position-z={-1.03} rotation-x={-Math.PI / 2} rotation-z={Math.PI / 2}>
          <circleGeometry args={[0.1, 3]} />
          <meshBasicMaterial color="#fff176" />
        </mesh>
      </group>

      {Array.from({ length: PUFFS }, (_, i) => (
        <sprite key={i} visible={false} ref={(s) => void (puffMeshes.current[i] = s)}>
          <spriteMaterial map={assets.dust} transparent depthWrite={false} />
        </sprite>
      ))}
    </group>
  );
}
