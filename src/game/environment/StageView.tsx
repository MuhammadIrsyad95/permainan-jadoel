"use client";

import { useMemo } from "react";
import { ARENA, WALL_SEGMENTS } from "@/config/arena";
import type { Obstacle, Stage } from "@/config/stages";
import { SignBoard } from "./Village";
import type { Sign } from "./villageGeometry";

/** Ground colours that give each field its own feel. */
const GROUND: Partial<Record<Stage["id"], string>> = {
  guci: "#c98d62",
  sikumbang: "#8f7a4a",
  rambuti: "#a86f45",
  tanahlapang: "#dcb877",
  lapau: "#9d8872",
};

function ObstacleView({ item, index }: { item: Obstacle; index: number }) {
  if (item.kind === "log") {
    return (
      <group position={[item.x, 0.07, item.z]} rotation-y={item.angle}>
        <mesh rotation-z={Math.PI / 2} castShadow receiveShadow>
          <cylinderGeometry args={[item.halfZ, item.halfZ * 1.15, item.halfX * 2, 8]} />
          <meshLambertMaterial color="#6d4526" flatShading />
        </mesh>
      </group>
    );
  }
  const { x, z, r } = item;
  if (item.kind === "jar") {
    return (
      <group position={[x, 0, z]}>
        <mesh position-y={r * 0.95} scale={[1, 1.15, 1]} castShadow>
          <sphereGeometry args={[r, 12, 10]} />
          <meshLambertMaterial color="#8a4a2c" flatShading />
        </mesh>
        <mesh position-y={r * 2.1} castShadow>
          <cylinderGeometry args={[r * 0.55, r * 0.4, r * 0.4, 10]} />
          <meshLambertMaterial color="#6e3820" />
        </mesh>
        <mesh position-y={r * 1.05} rotation-x={Math.PI / 2}>
          <torusGeometry args={[r * 1.0, r * 0.06, 6, 16]} />
          <meshLambertMaterial color="#e0b070" />
        </mesh>
      </group>
    );
  }
  if (item.kind === "can") {
    return (
      <group position={[x, 0.2, z]}>
        <mesh castShadow>
          <cylinderGeometry args={[r, r, 0.4, 12]} />
          <meshStandardMaterial color="#c9ced3" metalness={0.6} roughness={0.35} />
        </mesh>
        <mesh>
          <cylinderGeometry args={[r * 1.02, r * 1.02, 0.2, 12]} />
          <meshLambertMaterial color={index % 2 ? "#c62828" : "#1565c0"} />
        </mesh>
      </group>
    );
  }
  return (
    <mesh position={[x, r * 0.35, z]} scale={[1, 0.7, 1]} rotation-y={index * 1.7} castShadow receiveShadow>
      <dodecahedronGeometry args={[r, 0]} />
      <meshLambertMaterial color={item.kind === "root" ? "#5f3c22" : "#8f877b"} flatShading />
    </mesh>
  );
}

function Tree({ position, fruit }: { position: [number, number, number]; fruit?: string }) {
  return (
    <group position={position}>
      <mesh position-y={1.3} castShadow>
        <cylinderGeometry args={[0.22, 0.38, 2.6, 8]} />
        <meshLambertMaterial color="#6d4526" flatShading />
      </mesh>
      {[
        [0, 3.3, 0, 1.5],
        [1, 2.9, 0.3, 1],
        [-0.9, 2.8, -0.4, 1.05],
      ].map(([x, y, z, r], i) => (
        <mesh key={i} position={[x, y, z]} castShadow>
          <icosahedronGeometry args={[r, 1]} />
          <meshLambertMaterial color={i % 2 ? "#4c8b3c" : "#3f7a34"} flatShading />
        </mesh>
      ))}
      {fruit &&
        Array.from({ length: 22 }, (_, i) => {
          const a = i * 2.4;
          const y = 2.6 + ((i * 7) % 11) / 8;
          return (
            <mesh key={i} position={[Math.sin(a) * 1.45, y, Math.cos(a) * 1.45]}>
              <sphereGeometry args={[0.13, 6, 6]} />
              <meshLambertMaterial color={fruit} />
            </mesh>
          );
        })}
    </group>
  );
}

function Lamp({ position }: { position: [number, number, number] }) {
  return (
    <mesh position={position}>
      <sphereGeometry args={[0.14, 8, 8]} />
      <meshBasicMaterial color="#ffd978" fog={false} />
    </mesh>
  );
}

const LAPAU_SIGN: Sign = {
  text: "LAPAU OMDE",
  position: [0, 2.55, -7.38],
  rotationY: 0,
  width: 2.8,
  height: 0.6,
  background: "#4e2a17",
  color: "#ffe2a6",
};

/** Things that make a field recognisable, outside the area marbles matter in. */
function Landmarks({ id }: { id: Stage["id"] }) {
  if (id === "sikumbang") {
    return (
      <>
        <Tree position={[-7.6, 0, -3.6]} />
        <Tree position={[7.8, 0, -4.2]} />
        {Array.from({ length: 26 }, (_, i) => (
          <mesh key={i} position={[Math.sin(i * 2.4) * (3.4 + (i % 5)), 0.03, Math.cos(i * 2.4) * (3.4 + (i % 4))]} rotation={[-Math.PI / 2, 0, i]}>
            <circleGeometry args={[0.13, 5]} />
            <meshLambertMaterial color={i % 3 ? "#a98a2e" : "#8a6a24"} />
          </mesh>
        ))}
      </>
    );
  }
  if (id === "rambuti") {
    return (
      <>
        <Tree position={[-6.8, 0, -4.8]} fruit="#d8342c" />
        <Tree position={[7.4, 0, -2.6]} fruit="#d8342c" />
        <Tree position={[-7.8, 0, 3.4]} fruit="#e8a42c" />
      </>
    );
  }
  if (id === "tanahlapang") {
    return (
      <>
        {[-1, 1].map((side) => (
          <group key={side} position={[0, 0, side * 8]}>
            {[-2, 2].map((x) => (
              <mesh key={x} position={[x, 1, 0]} castShadow>
                <cylinderGeometry args={[0.08, 0.08, 2, 7]} />
                <meshLambertMaterial color="#c9a15a" />
              </mesh>
            ))}
            <mesh position-y={2}>
              <boxGeometry args={[4.1, 0.12, 0.12]} />
              <meshLambertMaterial color="#c9a15a" />
            </mesh>
          </group>
        ))}
      </>
    );
  }
  if (id === "lapau") {
    return (
      <>
        <group position={[0, 0, -8.4]}>
          <mesh position-y={1.1} castShadow>
            <boxGeometry args={[4.4, 2.2, 1.6]} />
            <meshLambertMaterial color="#9c6b3f" />
          </mesh>
          <mesh position={[0, 1.35, 0.82]}>
            <boxGeometry args={[3.2, 1, 0.05]} />
            <meshBasicMaterial color="#f7b955" />
          </mesh>
          <mesh position={[0, 2.95, 0.3]} rotation-x={0.18} castShadow>
            <boxGeometry args={[5.2, 0.14, 2.8]} />
            <meshLambertMaterial color="#7d3b23" />
          </mesh>
          <mesh position={[0, 0.45, 1.25]} castShadow>
            <boxGeometry args={[3.4, 0.12, 0.45]} />
            <meshLambertMaterial color="#8a5a34" />
          </mesh>
        </group>
        <SignBoard sign={LAPAU_SIGN} />
        <Lamp position={[-2.1, 2.3, -7.2]} />
        <Lamp position={[2.1, 2.3, -7.2]} />
        <Lamp position={[-7.6, 1.8, 1]} />
        <Lamp position={[7.6, 1.8, 1]} />
      </>
    );
  }
  return null;
}

/** The boundary logs, obstacles and ground patches; simulation.ts holds the matching colliders. */
export function StageView({ stage }: { stage: Stage }) {
  const segment = (Math.PI * 2 * ARENA.wallRadius) / WALL_SEGMENTS;
  const flat = useMemo<[number, number, number]>(() => [-Math.PI / 2, 0, 0], []);
  const tint = GROUND[stage.id];
  return (
    <>
      {tint && (
        <mesh rotation={flat} position-y={0.01} receiveShadow>
          <circleGeometry args={[ARENA.wallRadius, 40]} />
          <meshLambertMaterial color={tint} transparent opacity={0.55} depthWrite={false} />
        </mesh>
      )}
      {stage.zones.map((zone, i) => (
        <mesh key={i} rotation={flat} position={[zone.x, 0.015 + i * 0.0002, zone.z]} receiveShadow>
          <circleGeometry args={[zone.r, 28]} />
          <meshLambertMaterial color={zone.kind === "sand" ? "#f1d58f" : "#aeb4b2"} />
        </mesh>
      ))}
      {Array.from({ length: WALL_SEGMENTS }, (_, i) => {
        const a = (i / WALL_SEGMENTS) * Math.PI * 2;
        const r = ARENA.wallRadius + 0.12;
        return (
          <mesh key={i} position={[Math.sin(a) * r, 0.11, Math.cos(a) * r]} rotation={[0, a, Math.PI / 2]} castShadow receiveShadow>
            <cylinderGeometry args={[0.11, 0.11, segment - 0.12, 7]} />
            <meshLambertMaterial color={i % 2 ? "#b98f4b" : "#a67c3d"} flatShading />
          </mesh>
        );
      })}
      {stage.obstacles.map((item, i) => (
        <ObstacleView key={`${stage.id}-${i}`} item={item} index={i} />
      ))}
      <Landmarks id={stage.id} />
    </>
  );
}
