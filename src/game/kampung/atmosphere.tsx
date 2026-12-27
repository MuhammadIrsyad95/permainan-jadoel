"use client";

/**
 * The evening sky, and the surfaces: rusty corrugated sheet, stained plaster,
 * weatherboards and grit, all worked out in the shader, with no picture files.
 */
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { materialTextures } from "./textures";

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
    // Rising damp at the foot.
    float damp = 1.0 - smoothstep(0.15, 0.9, vSize.y + (blotch(vec2(u * 2.3, 1.7)) - 0.5) * 0.5);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.55, 0.58, 0.46), damp * 0.75);`,
  boards: "",
  sheet: `
    float seam = 1.0 - smoothstep(0.0, 0.03, fract(vSize.z / 1.25 + vSeed));
    diffuseColor.rgb *= 1.0 - seam * 0.2;`,
};

/** How each kind of surface takes its pictures: colour, and height for the relief. */
const TEXTURED: Record<Surface, string> = {
  grit: `
    float green = smoothstep(0.0, 0.05, diffuseColor.g - max(diffuseColor.r, diffuseColor.b));
    float shade = dot(diffuseColor.rgb, vec3(0.333));
    vec4 t; float depth;
    if (green > 0.5) {
      t = texture2D(groundMap, laid / 3.0);
      t.rgb *= mix(0.8, 1.2, texture2D(groundMap, laid / 23.0).g);
      depth = 0.045;
    } else if (flatWay.y > 0.6 && shade < 0.235) {
      t = texture2D(asphaltMap, laid / 2.5); depth = 0.012;
    } else if (flatWay.y > 0.6) {
      t = texture2D(pavingMap, laid / 2.0); depth = 0.02;
    } else {
      t = texture2D(plasterMap, laid / 3.0); depth = 0.012;
    }
    diffuseColor.rgb *= t.rgb * 2.0;
    relievo = t.a * depth;`,
  plaster: `
    vec4 t = texture2D(plasterMap, laid / 3.0 + vSeed);
    diffuseColor.rgb *= t.rgb * 2.0;
    relievo = t.a * 0.016;`,
  boards: `
    vec4 t = texture2D(boardsMap, vec2(u, vSize.y) / 1.52 + vSeed);
    diffuseColor.rgb *= t.rgb * 2.0;
    relievo = t.a * 0.022;`,
  sheet: `
    vec4 t = texture2D(sheetMap, vec2(u, vSize.z) / 1.6);
    diffuseColor.rgb *= t.rgb * 2.0;
    relievo = t.a * 0.05;`,
};

/** Speckle and blotches worked into a material from each point's place, so nothing needs unwrapping. */
export function surface(material: THREE.Material, kind: Surface, on: boolean, relief = true) {
  material.onBeforeCompile = (shader) => {
    // Weak devices keep the plain colours.
    if (!on) return;
    const maps = materialTextures();
    for (const [name, map] of Object.entries(maps)) shader.uniforms[`${name}Map`] = { value: map };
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
    // Without this the relief is compiled out, which saves several texture reads a pixel.
    if (relief) shader.defines = { ...shader.defines, RELIEF: "" };
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vGrain; varying vec3 vSize; varying float vSeed; varying float vAcross;\nuniform sampler2D plasterMap, boardsMap, sheetMap, pavingMap, asphaltMap, groundMap;\nfloat relievo = 0.0;${NOISE}`)
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float u = vAcross > 0.5 ? vSize.z : vSize.x;
        ${LAYERS[kind]}
        // The flat of the face in the world decides which way the picture is laid on it.
        vec3 flatWay = abs(normalize(cross(dFdx(vGrain), dFdy(vGrain))));
        vec2 laid = flatWay.y > 0.6 ? vGrain.xz : flatWay.x > flatWay.z ? vGrain.zy : vGrain.xy;
        ${TEXTURED[kind]}`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
        // Relief from the same noise: its slope on screen leans the normal, so low sun picks it out.
        #ifdef RELIEF
        float bump = relievo;
        vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
        vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
        float det = dot(sx, r1);
        normal = normalize(abs(det) * normal - sign(det) * (dFdx(bump) * r1 + dFdy(bump) * r2));
        #endif`,
      );
  };
  material.customProgramCacheKey = () => `kampung-${kind}-${on}-${relief}`;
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

/** Where the low sun stands, shared by the light and the sky. */
export const SUN_WAY = [-30, 26, 18] as const;

/** Seconds, for the wind; the sky keeps it running. */
const WIND = { value: 0 };

/** Someone rushing past or striking the ground: where (x, z), how hard, and how far it is felt. */
export const PASSER = { value: new THREE.Vector4(0, 0, 0, 5) };

/** Leaves and grass lean and flutter in the wind. */
export function sway(material: THREE.Material, on: boolean) {
  material.onBeforeCompile = (shader) => {
    if (!on) return;
    shader.uniforms.windTime = WIND;
    shader.uniforms.passer = PASSER;
    shader.fragmentShader = shader.fragmentShader.replace("#include <normal_fragment_begin>", "#include <normal_fragment_begin>\n#ifdef DOUBLE_SIDED\n  normal *= faceDirection;\n#endif");
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nuniform float windTime; uniform vec4 passer;").replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      #ifdef USE_INSTANCING
        float phase = instanceMatrix[3].x * 0.35 + instanceMatrix[3].z * 0.27;
        float lift = max(position.y, 0.0);
        float gust = sin(windTime * 1.3 + phase) + 0.4 * sin(windTime * 3.7 + phase * 2.0 + position.x * 3.0);
        transformed.x += gust * 0.028 * min(lift, 6.0);
        transformed.z += cos(windTime * 1.1 + phase) * 0.016 * min(lift, 6.0);
        // Pushed aside by whoever goes by, turned into the plant's own frame.
        vec2 away = instanceMatrix[3].xz - passer.xy;
        float shove = passer.z * max(0.0, 1.0 - length(away) / passer.w);
        if (shove > 0.0) {
          vec3 out3 = vec3(away.x, 0.0, away.y) / max(length(away), 0.3);
          vec3 ax = instanceMatrix[0].xyz, az = instanceMatrix[2].xyz;
          float by = shove * min(lift, 2.5) * 0.4;
          transformed.x += dot(out3, ax) / max(dot(ax, ax), 0.01) * by;
          transformed.z += dot(out3, az) / max(dot(az, az), 0.01) * by;
        }
      #endif`,
    );
  };
  material.customProgramCacheKey = () => `kampung-sway-passer-${on}`;
  material.needsUpdate = true;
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
        uniforms: { haze: { value: haze.clone() }, zenith: { value: new THREE.Color("#3f77c4") }, sun: { value: new THREE.Vector3(...SUN_WAY).normalize() }, time: { value: 0 } },
        vertexShader: `varying vec3 vWay;
          void main() { vWay = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `uniform vec3 haze; uniform vec3 zenith; uniform vec3 sun; uniform float time; varying vec3 vWay;
          ${NOISE}
          void main() {
            vec3 way = normalize(vWay);
            float up = max(way.y, 0.0);
            vec3 colour = mix(haze, zenith, smoothstep(0.02, 0.5, up));
            vec2 p = way.xz / (up + 0.18) * 1.6 + vec2(time * 0.006, 0.0);
            float cloud = blotch(p) * 0.55 + blotch(p * 2.7) * 0.3 + blotch(p * 6.0) * 0.15;
            cloud = smoothstep(0.5, 0.8, cloud) * smoothstep(0.03, 0.2, up);
            float toSun = max(dot(way, sun), 0.0);
            colour += vec3(1.0, 0.55, 0.22) * (pow(toSun, 6.0) * 0.28 + pow(toSun, 60.0) * 0.45);
            float shade = blotch(p * 2.7 + 0.35) * 0.5 + blotch(p * 6.0 + 0.35) * 0.5;
            colour = mix(colour, mix(vec3(0.55, 0.57, 0.68), vec3(1.0, 0.93, 0.82), shade + pow(toSun, 3.0) * 0.4), cloud * 0.9);
            colour = mix(colour, vec3(1.4, 1.15, 0.8), smoothstep(0.9993, 0.9997, toSun) * (1.0 - cloud));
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
    WIND.value = clock.elapsedTime;
    mesh.current.position.copy(camera.position);
    (mesh.current.material as THREE.ShaderMaterial).uniforms.time.value = clock.elapsedTime;
  });
  return <mesh ref={mesh} geometry={geometry} material={material} renderOrder={-10} frustumCulled={false} />;
}
