"use client";

/** Thin mountain mist lying in the gorge, the bamboo bend and over the fields, drifting slowly. */
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { seeded } from "@/game/environment/builder";
import { groundY } from "@/shared/kampung/terrain";

/** [x, z, half width, half depth, height above the ground] */
const BEDS = [
  [-170, 80, 60, 300, 5],
  [420, 240, 80, 170, 1.6],
  [250, 95, 70, 30, 2.2],
  [60, -600, 110, 90, 3.5],
  [120, 420, 130, 90, 3],
] as const;

export function Mist({ count }: { count: number }) {
  const { geometry, material } = useMemo(() => {
    const card = new THREE.PlaneGeometry(1, 1);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.index = card.index;
    geometry.setAttribute("position", card.getAttribute("position"));
    geometry.setAttribute("uv", card.getAttribute("uv"));
    const random = seeded(97);
    const at = new Float32Array(count * 3);
    const size = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const [x, z, w, d, up] = BEDS[i % BEDS.length];
      const [px, pz] = [x + (random() * 2 - 1) * w, z + (random() * 2 - 1) * d];
      at.set([px, groundY(px, pz) + up, pz], i * 3);
      size[i] = 26 + random() * 34;
    }
    geometry.setAttribute("at", new THREE.InstancedBufferAttribute(at, 3));
    geometry.setAttribute("size", new THREE.InstancedBufferAttribute(size, 1));
    geometry.instanceCount = count;
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { time: { value: 0 }, color: { value: new THREE.Color("#e8e6da") } },
      vertexShader: `attribute vec3 at; attribute float size; uniform float time; varying vec2 vUv; varying float vNear;
        void main() {
          vUv = uv;
          vec3 centre = at + vec3(sin(time * 0.05 + at.z) * 6.0, sin(time * 0.11 + at.x) * 0.5, 0.0);
          vec4 seen = viewMatrix * vec4(centre, 1.0);
          // It thins away close to the eye, so it never becomes a wall.
          vNear = smoothstep(10.0, 45.0, -seen.z);
          seen.xy += position.xy * vec2(size, size * 0.28);
          gl_Position = projectionMatrix * seen;
        }`,
      fragmentShader: `uniform vec3 color; varying vec2 vUv; varying float vNear;
        void main() {
          float soft = 1.0 - smoothstep(0.1, 0.5, length(vUv - 0.5));
          gl_FragColor = vec4(color, soft * vNear * 0.26);
          #include <colorspace_fragment>
        }`,
    });
    return { geometry, material };
  }, [count]);
  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );
  useFrame(({ clock }) => void (material.uniforms.time.value = clock.elapsedTime));
  return <mesh geometry={geometry} material={material} frustumCulled={false} renderOrder={3} />;
}
