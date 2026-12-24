"use client";

/**
 * The evening sky, and the surfaces: rusty corrugated sheet, stained plaster,
 * weatherboards and grit, all worked out in the shader, with no picture files.
 */
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

export type Surface = "grit" | "plaster" | "boards" | "sheet";

const NOISE = `
  float speck(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float blotch(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(speck(i), speck(i + vec2(1, 0)), f.x), mix(speck(i + vec2(0, 1)), speck(i + vec2(1, 1)), f.x), f.y);
  }`;

/** \`u\` runs along a face and \`vSize.y\` up it, both in metres. */
const LAYERS: Record<Surface, string> = {
  grit: "",
  plaster: `
    // Rising damp at the foot, rain streaks from the eaves, patched blotches.
    float damp = 1.0 - smoothstep(0.15, 0.9, vSize.y + (blotch(vec2(u * 2.3, 1.7)) - 0.5) * 0.5);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.55, 0.58, 0.46), damp * 0.75);
    float streak = smoothstep(0.55, 0.95, blotch(vec2(u * 5.0, vSize.y * 0.35 + vSeed)));
    diffuseColor.rgb *= 1.0 - streak * 0.16;
    diffuseColor.rgb *= 0.94 + 0.12 * blotch(vec2(u, vSize.y) * 1.4 + vSeed);`,
  boards: `
    // Horizontal weatherboards, each a little different, with a shadow line under the lap.
    float row = vSize.y / 0.19;
    float lap = 1.0 - smoothstep(0.0, 0.16, fract(row));
    float far = clamp(fwidth(row) * 2.5, 0.0, 1.0);
    diffuseColor.rgb *= 1.0 - mix(lap * 0.42, 0.07, far);
    diffuseColor.rgb *= 0.86 + 0.24 * speck(vec2(floor(row), floor(u * 0.6 + speck(vec2(floor(row), 3.0)) * 3.0)));
    float peel = smoothstep(0.66, 0.8, blotch(vec2(u * 3.0, row * 1.3) + vSeed));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.23, 0.17, 0.11), peel * 0.45);`,
  sheet: `
    // Corrugations running down the slope, with rust creeping in from old seams.
    float wave = u / 0.2 * 6.2831853;
    float soft = 1.0 - clamp(fwidth(u) / 0.08, 0.0, 1.0);
    diffuseColor.rgb *= 1.0 + sin(wave) * 0.2 * soft;
    float age = blotch(vec2(u * 0.55, vSize.z * 0.4) + vSeed * 17.0) + (blotch(vec2(u * 4.0, vSize.z * 0.6)) - 0.5) * 0.55;
    float rust = smoothstep(0.55, 0.85, age + vSeed * 0.3 - 0.12);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.075, 0.03) * (0.7 + 0.6 * blotch(vec2(u, vSize.z) * 3.0)), rust * 0.8);
    float seam = 1.0 - smoothstep(0.0, 0.03, fract(vSize.z / 1.25 + vSeed));
    diffuseColor.rgb *= 1.0 - seam * 0.22;`,
};

/** Speckle and blotches worked into a material from each point's place, so nothing needs unwrapping. */
export function surface(material: THREE.Material, kind: Surface, on: boolean) {
  material.onBeforeCompile = (shader) => {
    // Weak devices keep the plain colours.
    if (!on) return;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vGrain; varying vec3 vSize; varying float vSeed; varying float vAcross;")
      .replace(
        "#include <project_vertex>",
        `#include <project_vertex>
        vec4 grainAt = vec4(transformed, 1.0);
        vec3 stretch = vec3(1.0);
        vec3 origin = vec3(0.0);
        #ifdef USE_INSTANCING
          stretch = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
          origin = instanceMatrix[3].xyz;
          grainAt = instanceMatrix * grainAt;
        #endif
        vGrain = (modelMatrix * grainAt).xyz;
        vSize = position * stretch;
        vSeed = fract(sin(dot(origin.xz, vec2(12.9898, 78.233))) * 43758.5453);
        // Faces looking along x are measured along z, and the other way about.
        vAcross = step(abs(normal.z), abs(normal.x));`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vGrain; varying vec3 vSize; varying float vSeed; varying float vAcross;${NOISE}`)
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float u = vAcross > 0.5 ? vSize.z : vSize.x;
        ${LAYERS[kind]}
        vec2 grainUv = vGrain.xz + vec2(vGrain.y * 0.73, -vGrain.y * 0.91);
        // Fine grain fades out before it can shimmer in the distance.
        float fine = 1.0 - smoothstep(0.04, 0.22, max(fwidth(grainUv.x), fwidth(grainUv.y)));
        diffuseColor.rgb *= 1.0 + (blotch(grainUv * 0.9) - 0.5) * 0.14 + (blotch(grainUv * 7.0) - 0.5) * 0.22 * fine;`,
      );
  };
  material.customProgramCacheKey = () => `kampung-${kind}-${on}`;
  material.needsUpdate = true;
}

/** A sprig of leaves drawn on a canvas: the one picture the trees are made of. */
export function leafTexture() {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const g = canvas.getContext("2d")!;
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 110; i++) {
    const [a, r] = [random() * 6.283, Math.sqrt(random()) * size * 0.4];
    g.save();
    g.translate(size / 2 + Math.cos(a) * r, size / 2 + Math.sin(a) * r);
    g.rotate(random() * 6.283);
    const light = 55 + random() * 45;
    g.fillStyle = `rgb(${light * 0.78}%, ${light}%, ${light * 0.55}%)`;
    g.beginPath();
    g.ellipse(0, 0, 11, 4.6, 0, 0, 6.283);
    g.fill();
    g.restore();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** A dome that travels with the camera: haze at the horizon, blue above, slow clouds. */
export function Sky({ haze }: { haze: THREE.Color }) {
  const mesh = useRef<THREE.Mesh>(null);
  const geometry = useMemo(() => new THREE.SphereGeometry(900, 24, 12), []);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthTest: false,
        depthWrite: false,
        fog: false,
        uniforms: { haze: { value: haze.clone() }, zenith: { value: new THREE.Color("#6f9fd8") }, time: { value: 0 } },
        vertexShader: `varying vec3 vWay;
          void main() { vWay = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `uniform vec3 haze; uniform vec3 zenith; uniform float time; varying vec3 vWay;
          ${NOISE}
          void main() {
            vec3 way = normalize(vWay);
            float up = max(way.y, 0.0);
            vec3 colour = mix(haze, zenith, smoothstep(0.02, 0.5, up));
            vec2 p = way.xz / (up + 0.18) * 1.6 + vec2(time * 0.006, 0.0);
            float cloud = blotch(p) * 0.55 + blotch(p * 2.7) * 0.3 + blotch(p * 6.0) * 0.15;
            cloud = smoothstep(0.5, 0.8, cloud) * smoothstep(0.03, 0.2, up);
            colour = mix(colour, vec3(1.0, 0.95, 0.9), cloud * 0.8);
            gl_FragColor = vec4(colour, 1.0);
            #include <colorspace_fragment>
          }`,
      }),
    [haze],
  );
  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );
  useFrame(({ camera, clock }) => {
    if (!mesh.current) return;
    mesh.current.position.copy(camera.position);
    (mesh.current.material as THREE.ShaderMaterial).uniforms.time.value = clock.elapsedTime;
  });
  return <mesh ref={mesh} geometry={geometry} material={material} renderOrder={-10} frustumCulled={false} />;
}
