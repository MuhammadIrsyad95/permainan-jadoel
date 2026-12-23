"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { Kid, type Motion } from "@/game/characters/Kid";
import { controls, resetControls } from "@/game/controls/controlState";
import { dirtTexture, signTexture } from "@/game/environment/textures";
import { angleDelta } from "@/game/marble/TurnActors";
import { sendMove } from "@/net/session";
import { PETAK_RULES } from "@/shared/petak/game";
import { PETAK_MAP } from "@/shared/petak/map";
import { stepMovement } from "@/shared/petak/movement";
import type { RoomPlayer } from "@/shared/protocol";
import { netData, useOnline } from "@/store/online";
import { buildPetakVillage } from "./petakVillage";

/** Direction from keyboard and joystick; the camera always looks north (-z). */
function readInput() {
  const { keys, joystick } = controls;
  const has = (...codes: string[]) => (codes.some((c) => keys.has(c)) ? 1 : 0);
  let x = joystick.x + has("KeyD", "ArrowRight") - has("KeyA", "ArrowLeft");
  let z = -joystick.y + has("KeyS", "ArrowDown") - has("KeyW", "ArrowUp");
  const length = Math.hypot(x, z);
  if (length < 0.15) return { x: 0, z: 0 };
  if (length > 1) {
    x /= length;
    z /= length;
  }
  return { x, z };
}

function PetakPlayer({ player, self }: { player: RoomPlayer; self: boolean }) {
  const group = useRef<THREE.Group>(null);
  const cone = useRef<THREE.Mesh>(null);
  const motion = useRef<Motion>("idle");
  const placed = useRef(false);
  const label = useMemo(
    () => signTexture(player.name, 2, 0.5, self ? "#f58a21" : "#fff6e0", self ? "#ffffff" : "#5d3a22"),
    [player.name, self],
  );
  useEffect(() => () => label.dispose(), [label]);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const g = group.current;
    const petak = useOnline.getState().petak;
    const seen = netData.positions.get(player.seat);
    const state = petak?.players.find((p) => p.seat === player.seat);
    if (!g) return;
    g.visible = Boolean(seen && state);
    if (!seen || !state) {
      // Reappear in the right place rather than sliding across the map.
      placed.current = false;
      return;
    }
    if (!placed.current) {
      placed.current = true;
      g.position.set(seen.x, 0, seen.z);
      g.rotation.y = seen.heading;
    }

    const isSeeker = state.role === "seeker";
    const frozen = state.status !== "playing" || petak?.phase === "over" || (isSeeker && petak?.phase === "hiding");
    let { heading, moving } = seen;

    if (self && !frozen) {
      // Predict our own movement, then ease towards what the server says.
      const input = readInput();
      moving = Math.hypot(input.x, input.z) > 0.1;
      const speed = isSeeker ? PETAK_RULES.seekerSpeed : PETAK_RULES.hiderSpeed;
      const next = stepMovement(g.position, input, speed, delta);
      const error = Math.hypot(seen.x - next.x, seen.z - next.z);
      const k = error > 2.5 ? 1 : 1 - Math.exp(-(moving ? 1.5 : 10) * delta);
      g.position.set(next.x + (seen.x - next.x) * k, 0, next.z + (seen.z - next.z) * k);
      if (moving) heading = Math.atan2(input.x, input.z);
    } else {
      const k = 1 - Math.exp(-14 * delta);
      g.position.x += (seen.x - g.position.x) * k;
      g.position.z += (seen.z - g.position.z) * k;
    }

    g.rotation.y += angleDelta(g.rotation.y, heading) * Math.min(1, delta * 12);
    motion.current = state.status === "safe" ? "cheer" : state.status === "found" ? "sit" : moving ? "walk" : "idle";
    if (cone.current) cone.current.visible = isSeeker && petak?.phase === "seeking";
  });

  return (
    <group ref={group} visible={false} userData={{ seat: player.seat }}>
      <Kid look={player.look} motion={motion} />
      {/* Shows how far "Ketemu!" reaches. */}
      <mesh ref={cone} rotation-x={-Math.PI / 2} position-y={0.04} visible={false}>
        <circleGeometry
          args={[PETAK_RULES.tagRange, 24, -Math.PI / 2 - PETAK_RULES.tagHalfAngle, PETAK_RULES.tagHalfAngle * 2]}
        />
        <meshBasicMaterial color="#ffe14d" transparent opacity={0.22} depthWrite={false} />
      </mesh>
      <sprite position={[0, 2.15, 0]} scale={[1.5, 0.375, 1]} renderOrder={10}>
        {/* Our own tag shows through walls so we never lose ourselves. */}
        <spriteMaterial map={label} depthTest={!self} transparent />
      </sprite>
    </group>
  );
}

function FollowCamera() {
  const target = useRef(new THREE.Vector3(0, 0, 0));
  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const camera = state.camera as THREE.PerspectiveCamera;
    const seat = useOnline.getState().seat;
    const me = netData.positions.get(seat);
    if (me) target.current.lerp(new THREE.Vector3(me.x, 0, me.z), 1 - Math.exp(-7 * delta));
    const portrait = state.size.width < state.size.height;
    const wide = portrait ? 1.35 : 1;
    camera.position.set(target.current.x, 13 * wide, target.current.z + 9.5 * wide);
    camera.lookAt(target.current);
    const fov = portrait ? 58 : 44;
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
  });
  return null;
}

export default function PetakScene() {
  const players = useOnline((s) => s.room?.players);
  const seat = useOnline((s) => s.seat);
  const geometry = useMemo(() => buildPetakVillage(), []);
  const ground = useMemo(() => dirtTexture(), []);
  useEffect(
    () => () => {
      geometry.dispose();
      ground.dispose();
    },
    [geometry, ground],
  );
  useEffect(() => {
    resetControls();
    return resetControls;
  }, []);

  const last = useRef({ at: 0, x: 0, z: 0 });
  useFrame(() => {
    const input = readInput();
    const now = performance.now();
    const changed = Math.abs(input.x - last.current.x) + Math.abs(input.z - last.current.z) > 0.05;
    // Send changes promptly and repeat now and then while held.
    if ((changed && now - last.current.at > 50) || (now - last.current.at > 250 && (input.x || input.z))) {
      last.current = { at: now, ...input };
      sendMove(input);
    }
  });

  return (
    <group>
      <FollowCamera />
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <circleGeometry args={[60, 48]} />
        <meshLambertMaterial map={ground} />
      </mesh>
      <mesh geometry={geometry} castShadow receiveShadow>
        <meshLambertMaterial vertexColors flatShading />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.02}>
        <ringGeometry args={[PETAK_MAP.baseRadius - 0.12, PETAK_MAP.baseRadius, 40]} />
        <meshBasicMaterial color="#ffffff" />
      </mesh>
      {players?.map((player) => (
        <PetakPlayer key={player.seat} player={player} self={player.seat === seat} />
      ))}
    </group>
  );
}
