"use client";

/** How the tiger's strength shows: dust thrown off the ground, a ring of force, and amber streaks in the air. */
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

/** Written by the player every frame, read here and by the body. */
export const tiger = {
  /** 0..1: how strongly the eyes and claws show. */
  glow: 0,
  /** 0..1 while gathering for a leap. */
  charge: 0,
  /** Leave a streak where the body is. */
  trail: false,
  at: new THREE.Vector3(),
  /** Awake: energy rises off the body. */
  aura: false,
  /** Claw marks not yet shown. */
  slashes: [] as { x: number; y: number; z: number; heading: number; side: number; size: number }[],
  /** Take-offs and landings not yet shown. */
  bursts: [] as { x: number; y: number; z: number; strength: number }[],
};

const DUST = 260;
const STREAK = 150;

/** Points that are born somewhere, drift and fade; the card does the moving. */
function motes(count: number, color: string, size: number, life: number, fall: number, blending: THREE.Blending) {
  const geometry = new THREE.BufferGeometry();
  for (const name of ["position", "way"]) geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute("born", new THREE.BufferAttribute(new Float32Array(count).fill(-99), 1).setUsage(THREE.DynamicDrawUsage));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending,
    uniforms: { time: { value: 0 }, color: { value: new THREE.Color(color) }, size: { value: size }, life: { value: life }, fall: { value: fall } },
    vertexShader: `attribute vec3 way; attribute float born; uniform float time, size, life, fall; varying float vFade;
      void main() {
        float age = time - born;
        vFade = 1.0 - clamp(age / life, 0.0, 1.0);
        vec3 at = position + way * (1.0 - exp(-age * 2.5)) / 2.5 - vec3(0.0, fall * age * age, 0.0);
        vec4 seen = viewMatrix * vec4(at, 1.0);
        gl_Position = vFade > 0.0 && age >= 0.0 ? projectionMatrix * seen : vec4(2.0, 2.0, 2.0, 1.0);
        gl_PointSize = min(64.0, size * (1.6 - vFade * 0.6) * 90.0 / -seen.z);
      }`,
    fragmentShader: `uniform vec3 color; varying float vFade;
      void main() {
        float soft = 1.0 - smoothstep(0.1, 0.5, length(gl_PointCoord - 0.5));
        gl_FragColor = vec4(color, soft * vFade * 0.75);
        #include <colorspace_fragment>
      }`,
  });
  let next = 0;
  const add = (time: number, x: number, y: number, z: number, vx: number, vy: number, vz: number) => {
    const { position, way, born } = geometry.attributes as Record<string, THREE.BufferAttribute>;
    position.setXYZ(next, x, y, z);
    way.setXYZ(next, vx, vy, vz);
    born.setX(next, time);
    position.needsUpdate = way.needsUpdate = born.needsUpdate = true;
    next = (next + 1) % count;
  };
  return { geometry, material, add };
}

export function TigerFx() {
  const ring = useRef<THREE.Mesh>(null);
  const aura = useRef<THREE.Mesh>(null);
  const shock = useRef({ age: 9, size: 1 });
  const marks = useRef<(THREE.Group | null)[]>([]);
  const slash = useRef({ next: 0, age: [9, 9, 9] });
  const fx = useMemo(
    () => ({
      dust: motes(DUST, "#c9b08a", 3.2, 1.1, 1.4, THREE.NormalBlending),
      streak: motes(STREAK, "#ff9a2e", 2.2, 0.45, 0, THREE.AdditiveBlending),
      circle: new THREE.RingGeometry(0.82, 1, 40).rotateX(-Math.PI / 2),
      ringMaterial: new THREE.MeshBasicMaterial({ color: "#ffe2b0", transparent: true, opacity: 0, depthWrite: false }),
      arcs: [0.55, 0.72, 0.89].map((r) => new THREE.RingGeometry(r, r + 0.055, 24, 1, -1.1, 2.2)),
      markMaterials: [0, 1, 2].map(() => new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1.4, 0.2), transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false })),
      auraMaterial: new THREE.MeshBasicMaterial({ color: "#ff8c1a", transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }),
    }),
    [],
  );
  useEffect(
    () => () => {
      [fx.dust, fx.streak].forEach((m) => {
        m.geometry.dispose();
        m.material.dispose();
      });
      fx.circle.dispose();
      fx.ringMaterial.dispose();
      fx.auraMaterial.dispose();
      [...fx.arcs, ...fx.markMaterials].forEach((x) => x.dispose());
      tiger.slashes.length = 0;
      tiger.aura = false;
      tiger.bursts.length = 0;
      Object.assign(tiger, { glow: 0, charge: 0, trail: false });
    },
    [fx],
  );

  useFrame(({ clock }, delta) => {
    const time = clock.elapsedTime;
    for (const m of [fx.dust, fx.streak]) m.material.uniforms.time.value = time;
    for (const burst of tiger.bursts.splice(0)) {
      const small = burst.strength < 0;
      const n = small ? 6 : Math.round(25 + burst.strength * 70);
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const out = (2 + Math.random() * 7) * (0.4 + Math.abs(burst.strength) * (small ? 0.2 : 1));
        fx.dust.add(time, burst.x + Math.cos(a) * 0.4, burst.y + 0.15, burst.z + Math.sin(a) * 0.4, Math.cos(a) * out, 0.6 + Math.random() * 3 * Math.abs(burst.strength), Math.sin(a) * out);
      }
      if (small || burst.strength < 0.12) continue;
      shock.current = { age: 0, size: 1.5 + burst.strength * 6 };
      ring.current?.position.set(burst.x, burst.y + 0.12, burst.z);
    }
    if (tiger.trail) {
      for (let i = 0; i < 3; i++) {
        const spread = () => (Math.random() - 0.5) * 0.7;
        fx.streak.add(time, tiger.at.x + spread(), tiger.at.y + 0.7 + spread(), tiger.at.z + spread(), 0, 0, 0);
      }
    }
    if (tiger.aura && Math.random() < delta * 40) {
      const a = Math.random() * Math.PI * 2;
      fx.streak.add(time, tiger.at.x + Math.cos(a) * 0.45, tiger.at.y + Math.random() * 0.8, tiger.at.z + Math.sin(a) * 0.45, 0, 3.5, 0);
    }
    const cut = slash.current;
    for (const claw of tiger.slashes.splice(0)) {
      const i = cut.next++ % 3;
      const mark = marks.current[i];
      if (!mark) continue;
      cut.age[i] = 0;
      mark.position.set(claw.x + Math.sin(claw.heading) * 0.7, claw.y + 0.9, claw.z + Math.cos(claw.heading) * 0.7);
      mark.rotation.set(0, claw.heading, claw.side * 0.7);
      mark.scale.setScalar(claw.size);
    }
    marks.current.forEach((mark, i) => {
      if (!mark) return;
      cut.age[i] += delta;
      const t = Math.min(1, cut.age[i] / 0.22);
      mark.visible = t < 1;
      // The stroke sweeps round as it fades.
      mark.children[0].rotation.z = (1 - t) * 1.2 - 0.6;
      (((mark.children[0] as THREE.Group).children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - t);
    });
    const s = shock.current;
    s.age += delta;
    if (ring.current) {
      const t = Math.min(1, s.age / 0.5);
      ring.current.visible = t < 1;
      ring.current.scale.setScalar(0.4 + s.size * (1 - (1 - t) * (1 - t)));
      (ring.current.material as THREE.MeshBasicMaterial).opacity = 0.7 * (1 - t);
    }
    if (aura.current) {
      aura.current.visible = tiger.charge > 0;
      aura.current.position.set(tiger.at.x, tiger.at.y + 0.1, tiger.at.z);
      // It draws in as the strength gathers.
      aura.current.scale.setScalar(1.7 - tiger.charge);
      (aura.current.material as THREE.MeshBasicMaterial).opacity = 0.25 + tiger.charge * 0.6;
    }
  });

  return (
    <>
      <points geometry={fx.dust.geometry} material={fx.dust.material} frustumCulled={false} />
      <points geometry={fx.streak.geometry} material={fx.streak.material} frustumCulled={false} />
      <mesh ref={ring} geometry={fx.circle} material={fx.ringMaterial} />
      <mesh ref={aura} geometry={fx.circle} material={fx.auraMaterial} />
      {fx.markMaterials.map((material, i) => (
        <group key={i} ref={(node) => void (marks.current[i] = node)} visible={false}>
          <group>
            {fx.arcs.map((arc, k) => (
              <mesh key={k} geometry={arc} material={material} />
            ))}
          </group>
        </group>
      ))}
    </>
  );
}
