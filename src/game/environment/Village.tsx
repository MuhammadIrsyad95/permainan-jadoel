"use client";

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { QUALITY_PRESETS } from "@/config/quality";
import type { Shape } from "@/config/stages";
import { useQualityLevel } from "@/store/settings";
import { seeded } from "./builder";
import { boundaryTexture, dirtTexture, radialTexture, signTexture } from "./textures";
import { buildVillage, type Sign } from "./villageGeometry";

export function SignBoard({ sign }: { sign: Sign }) {
  const texture = useMemo(
    () => signTexture(sign.text, sign.width, sign.height, sign.background, sign.color),
    [sign],
  );
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <mesh position={sign.position} rotation={[0, sign.rotationY, 0]}>
      <planeGeometry args={[sign.width, sign.height]} />
      <meshLambertMaterial map={texture} />
    </mesh>
  );
}

/** Instanced decoration scattered in a ring around the playground. */
function Scatter({
  count,
  seed,
  minRadius,
  maxRadius,
  scale,
  y,
  geometry,
  colors,
}: {
  count: number;
  seed: number;
  minRadius: number;
  maxRadius: number;
  scale: [number, number];
  y: number;
  geometry: THREE.BufferGeometry;
  colors: string[];
}) {
  const ref = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const random = seeded(seed);
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const angle = random() * Math.PI * 2;
      // sqrt keeps the density even across the ring.
      const radius = Math.sqrt(minRadius ** 2 + random() * (maxRadius ** 2 - minRadius ** 2));
      const size = scale[0] + random() * (scale[1] - scale[0]);
      dummy.position.set(Math.sin(angle) * radius, y * size, Math.cos(angle) * radius);
      dummy.rotation.set(0, random() * Math.PI, 0);
      dummy.scale.setScalar(size);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, color.set(colors[Math.floor(random() * colors.length)]));
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [count, seed, minRadius, maxRadius, scale, y, colors]);

  return (
    <instancedMesh key={count} ref={ref} args={[geometry, undefined, count]} receiveShadow>
      <meshLambertMaterial />
    </instancedMesh>
  );
}

function grassGeometry() {
  const blades: number[] = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const [sx, sz] = [Math.sin(a) * 0.08, Math.cos(a) * 0.08];
    const [tx, tz] = [Math.sin(a) * 0.2, Math.cos(a) * 0.2];
    const [px, pz] = [Math.cos(a) * 0.04, -Math.sin(a) * 0.04];
    const tip = 0.22 + (i % 2) * 0.1;
    // Both windings, so blades are visible from every side.
    blades.push(sx - px, 0, sz - pz, sx + px, 0, sz + pz, tx, tip, tz);
    blades.push(sx + px, 0, sz + pz, sx - px, 0, sz - pz, tx, tip, tz);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(blades, 3));
  geometry.setAttribute(
    "normal",
    new THREE.Float32BufferAttribute(Array.from({ length: blades.length / 3 }, () => [0, 1, 0]).flat(), 3),
  );
  return geometry;
}

const GRASS_COLORS = ["#6aa84f", "#86b84a", "#5c9646", "#9cbc55"];
const PEBBLE_COLORS = ["#9d9488", "#b4aa9a", "#877d72", "#c7bca8"];
const GRASS_SCALE: [number, number] = [0.6, 1.6];
const PEBBLE_SCALE: [number, number] = [0.4, 0.95];

/** Side of the square the boundary is drawn on. */
const LINE_SIZE = 8;

function Boundary({ shape }: { shape: Shape }) {
  const texture = useMemo(() => boundaryTexture(shape, LINE_SIZE), [shape]);
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <mesh rotation-x={-Math.PI / 2} position-y={0.018}>
      <planeGeometry args={[LINE_SIZE, LINE_SIZE]} />
      <meshBasicMaterial map={texture} transparent depthWrite={false} />
    </mesh>
  );
}

/** `shape` is the marble field's boundary; leave it out for games without one. */
export function Village({ shape }: { shape?: Shape }) {
  const preset = QUALITY_PRESETS[useQualityLevel()];
  const village = useMemo(() => buildVillage(), []);
  const textures = useMemo(
    () => ({
      dirt: dirtTexture(),
      earth: radialTexture("rgba(222,178,122,0.85)", "rgba(222,178,122,0)", 0.55),
      lawn: radialTexture("rgba(110,160,70,0)", "rgba(110,160,70,0.85)", 0.22),
      shade: radialTexture("rgba(60,35,15,0.45)", "rgba(60,35,15,0)", 0.35),
    }),
    [],
  );
  const grass = useMemo(() => grassGeometry(), []);
  const pebble = useMemo(() => new THREE.DodecahedronGeometry(0.06, 0), []);

  useEffect(
    () => () => {
      village.geometry.dispose();
      Object.values(textures).forEach((t) => t.dispose());
      grass.dispose();
      pebble.dispose();
    },
    [village, textures, grass, pebble],
  );

  const flat: [number, number, number] = [-Math.PI / 2, 0, 0];

  return (
    <group>
      <mesh rotation={flat} receiveShadow>
        <circleGeometry args={[70, 48]} />
        <meshLambertMaterial map={textures.dirt} />
      </mesh>
      {/* Grassy outskirts fading into the dirt playground */}
      <mesh rotation={flat} position-y={0.004} receiveShadow>
        <circleGeometry args={[46, 48]} />
        <meshLambertMaterial map={textures.lawn} transparent depthWrite={false} />
      </mesh>
      <mesh rotation={flat} position-y={0.008} receiveShadow>
        <circleGeometry args={[7.5, 40]} />
        <meshLambertMaterial map={textures.earth} transparent depthWrite={false} />
      </mesh>
      {village.shades.map((shade, i) => (
        <mesh key={i} rotation={flat} position={[shade.x, 0.012 + i * 0.00005, shade.z]}>
          <planeGeometry args={[shade.radius * 2, shade.radius * 2]} />
          <meshBasicMaterial map={textures.shade} transparent depthWrite={false} />
        </mesh>
      ))}

      <mesh geometry={village.geometry} castShadow receiveShadow>
        <meshLambertMaterial vertexColors flatShading />
      </mesh>
      {shape && <Boundary shape={shape} />}
      {village.signs.map((sign) => (
        <SignBoard key={sign.text} sign={sign} />
      ))}

      <Scatter count={preset.grass} seed={11} minRadius={8.8} maxRadius={27} scale={GRASS_SCALE} y={0} geometry={grass} colors={GRASS_COLORS} />
      <Scatter count={preset.pebbles} seed={23} minRadius={3.4} maxRadius={16} scale={PEBBLE_SCALE} y={0.02} geometry={pebble} colors={PEBBLE_COLORS} />
    </group>
  );
}
