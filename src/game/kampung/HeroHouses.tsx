"use client";

/** The buildings built in full (hero.ts): detailed close by, a plain body with the same roof farther off. */
import { Detailed } from "@react-three/drei";
import { useEffect, useMemo } from "react";
import type * as THREE from "three";
import { FITTED } from "@/shared/kampung/houses";
import { facingCompass, OBSERVED } from "@/shared/kampung/observed";
import { groundY } from "@/shared/kampung/terrain";
import { heroHouse, type Stuff } from "./hero";

export function HeroHouses({ materials }: { materials: Record<Stuff, THREE.Material> }) {
  const houses = useMemo(
    () =>
      FITTED.blocks.flatMap((block) => {
        const info = OBSERVED[block.building];
        if (!info?.hero) return [];
        const [x, z, w, d, turn] = facingCompass(block.rect, info.front);
        return [{ key: block.building, position: [x, groundY(x, z), z] as [number, number, number], turn, near: heroHouse(info.hero, w, d, true), far: heroHouse(info.hero, w, d, false) }];
      }),
    [],
  );
  useEffect(() => () => houses.forEach((h) => [h.near, h.far].forEach((parts) => Object.values(parts).forEach((g) => g.dispose()))), [houses]);
  return houses.map((house) => (
    <Detailed key={house.key} distances={[0, 70]} position={house.position} rotation-y={house.turn}>
      {[house.near, house.far].map((parts, level) => (
        <group key={level}>
          {(Object.keys(parts) as Stuff[]).map((stuff) => (
            <mesh key={stuff} geometry={parts[stuff]} material={materials[stuff]} castShadow={level === 0 && stuff !== "glass"} receiveShadow={stuff !== "sheet"} />
          ))}
        </group>
      ))}
    </Detailed>
  ));
}
