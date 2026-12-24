"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { PHYSICS } from "@/config/arena";
import { DEFAULT_LOOK } from "@/config/character";
import { getShooter, GOLD_LOOK, TARGET_LOOKS } from "@/config/marbles";
import { controls, resetAim, resetControls } from "@/game/controls/controlState";
import { updateLocalInput } from "@/game/controls/localInput";
import { canHumanShoot, usePointerAim } from "@/game/controls/usePointerAim";
import { MarbleMesh } from "@/game/marble/MarbleBody";
import type { PlayerIndex } from "@/game/marble/rules";
import { angleDelta, TurnActors, type TurnActorsHandle } from "@/game/marble/TurnActors";
import { playFanfare } from "@/lib/audio";
import { sendAim, sendShot } from "@/net/session";
import type { BallsMessage } from "@/shared/protocol";
import { useGame } from "@/store/game";
import { roll } from "./roll";
import { netData, useOnline } from "@/store/online";

/** Show marbles slightly in the past so there are always two updates to blend. */
const DELAY_MS = 90;

/** The two server updates around `time`, and how far between them it falls. */
function sample(time: number): { a: BallsMessage; b: BallsMessage; t: number } | null {
  const buffer = netData.balls;
  if (buffer.length === 0) return null;
  let i = buffer.length - 1;
  while (i > 0 && buffer[i].at > time) i--;
  const a = buffer[i];
  const b = buffer[Math.min(i + 1, buffer.length - 1)];
  const t = b.at === a.at ? 0 : THREE.MathUtils.clamp((time - a.at) / (b.at - a.at), 0, 1);
  return { a: a.data, b: b.data, t };
}

export default function OnlineKelerengScene() {
  usePointerAim();

  const targets = useGame((s) => s.match.targets);
  const room = useOnline((s) => s.room);
  const seated = [0, 1].map((seat) => room?.players.find((p) => p.seat === seat));
  const specs = [getShooter(seated[0]?.shooter ?? "bening"), getShooter(seated[1]?.shooter ?? "susu")] as const;

  const actors = useRef<TurnActorsHandle>(null);
  const meshes = useRef(new Map<number, THREE.Group>());
  const shooters = useRef(new Map<number, THREE.Group>());
  const turn = useRef<PlayerIndex | null>(null);
  const mySpot = useRef({ angle: 0, radius: 4.3 });
  const lastSent = useRef({ at: 0, key: "" });
  const celebrated = useRef(false);

  useEffect(() => {
    resetControls();
    return resetControls;
  }, []);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const { match, phase, online } = useGame.getState();
    if (!online) return;
    const me = online.seat as PlayerIndex;
    const active = match.turn;

    if (phase === "aim" && active !== turn.current) {
      if (turn.current === me) mySpot.current = { angle: controls.standAngle, radius: controls.standRadius };
      turn.current = active;
      if (active === me) {
        controls.standAngle = mySpot.current.angle;
        controls.standRadius = mySpot.current.radius;
      }
      resetAim();
    }

    let walking = false;
    if (phase === "aim" && active === me) {
      walking = updateLocalInput(delta);
      const aim = {
        angle: controls.standAngle,
        radius: controls.standRadius,
        offset: controls.aimOffset,
        power: controls.power,
      };
      if (controls.fireRequested && canHumanShoot() && !netData.shotSent) {
        netData.shotSent = true;
        sendShot(aim);
        controls.fireRequested = false;
      }
      // Let the opponent watch us line up, about 12 times a second.
      const key = `${aim.angle.toFixed(2)},${aim.radius.toFixed(2)},${aim.offset.toFixed(2)},${aim.power.toFixed(2)}`;
      const now = performance.now();
      if (now - lastSent.current.at > 80 && key !== lastSent.current.key) {
        lastSent.current = { at: now, key };
        sendAim(aim);
      }
    } else if (netData.aim && netData.aim.seat === active) {
      const { aim } = netData.aim;
      const gap = angleDelta(controls.standAngle, aim.angle);
      const k = 1 - Math.exp(-12 * delta);
      controls.standAngle += gap * k;
      controls.standRadius += (aim.radius - controls.standRadius) * k;
      controls.aimOffset += (aim.offset - controls.aimOffset) * k;
      controls.power = phase === "aim" ? aim.power : 0;
      walking = phase === "aim" && Math.abs(gap) > 0.03;
    }

    // Marbles: from the live stream while rolling, otherwise where they came to rest.
    const live = phase === "rolling" ? sample(performance.now() - DELAY_MS) : null;
    const marbles: { x: number; z: number; radius: number }[] = [];
    for (const target of match.targets) {
      const group = meshes.current.get(target.id);
      if (!group) continue;
      let x = target.x;
      let y = PHYSICS.targetRadius;
      let z = target.z;
      const a = live?.a.targets.find((t) => t[0] === target.id);
      const b = live?.b.targets.find((t) => t[0] === target.id);
      if (live && a && b) {
        x = a[1] + (b[1] - a[1]) * live.t;
        y = a[2] + (b[2] - a[2]) * live.t;
        z = a[3] + (b[3] - a[3]) * live.t;
      }
      roll(group, x, y, z, PHYSICS.targetRadius);
      marbles.push({ x, z, radius: PHYSICS.targetRadius });
    }

    let shooter: { x: number; z: number } | null = null;
    const a = live?.a.shooter;
    const b = live?.b.shooter;
    for (const seat of [0, 1] as const) {
      const group = shooters.current.get(seat);
      if (!group) continue;
      group.visible = Boolean(a && b && a.seat === seat);
      if (!group.visible || !live || !a || !b) continue;
      const x = a.x + (b.x - a.x) * live.t;
      const z = a.z + (b.z - a.z) * live.t;
      roll(group, x, a.y + (b.y - a.y) * live.t, z, specs[seat].radius);
      shooter = { x, z };
      marbles.push({ x, z, radius: specs[seat].radius });
    }

    actors.current?.update(delta, { active, walking, shooter, marbles, targets: match.targets });

    if (phase === "over" && !celebrated.current) {
      celebrated.current = true;
      playFanfare();
    } else if (phase !== "over") celebrated.current = false;
  });

  return (
    <group>
      {targets.map((marble) => {
        const gold = marble.points > 1;
        return (
          <group
            key={marble.id}
            position={[marble.x, PHYSICS.targetRadius, marble.z]}
            ref={(group) => {
              if (!group) return;
              meshes.current.set(marble.id, group);
              return () => void meshes.current.delete(marble.id);
            }}
          >
            <MarbleMesh
              look={gold ? GOLD_LOOK : TARGET_LOOKS[marble.id % TARGET_LOOKS.length]}
              radius={PHYSICS.targetRadius}
              metal={gold}
            />
          </group>
        );
      })}
      {[0, 1].map((seat) => (
        <group
          key={seat}
          visible={false}
          ref={(group) => {
            if (!group) return;
            shooters.current.set(seat, group);
            return () => void shooters.current.delete(seat);
          }}
        >
          <MarbleMesh look={specs[seat].look} radius={specs[seat].radius} />
        </group>
      ))}
      <TurnActors
        ref={actors}
        looks={[seated[0]?.look ?? DEFAULT_LOOK, seated[1]?.look ?? DEFAULT_LOOK]}
        specs={[specs[0], specs[1]]}
      />
    </group>
  );
}
