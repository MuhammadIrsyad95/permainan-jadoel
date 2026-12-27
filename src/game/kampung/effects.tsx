"use client";

/** Water, drifting leaves and the finishing passes over the whole picture. */
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { FXAAPass } from "three/examples/jsm/postprocessing/FXAAPass.js";
import { seeded } from "@/game/environment/builder";
import { SUN_WAY } from "./atmosphere";

/** Rippling water: the sky mirrored more at a grazing angle, with a glitter towards the sun. */
export function Water({ geometry }: { geometry: THREE.BufferGeometry }) {
  const mesh = useRef<THREE.Mesh>(null);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        fog: true,
        transparent: true,
        uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { time: { value: 0 }, sun: { value: new THREE.Vector3(...SUN_WAY).normalize() } }]),
        vertexShader: `#include <fog_pars_vertex>
          varying vec3 vAt;
          void main() {
            vAt = (modelMatrix * vec4(position, 1.0)).xyz;
            vec4 mvPosition = viewMatrix * vec4(vAt, 1.0);
            gl_Position = projectionMatrix * mvPosition;
            #include <fog_vertex>
          }`,
        fragmentShader: `#include <fog_pars_fragment>
          uniform float time; uniform vec3 sun; varying vec3 vAt;
          void main() {
            vec2 p = vAt.xz;
            vec2 slope = vec2(0.0);
            for (int i = 0; i < 4; i++) {
              float a = float(i) * 1.9;
              vec2 way = vec2(cos(a), sin(a));
              float f = 0.9 + float(i) * 0.83;
              slope += way * cos(dot(p, way) * f + time * (1.1 + float(i) * 0.4)) * 0.07 / (1.0 + float(i) * 0.4);
            }
            vec3 n = normalize(vec3(-slope.x, 1.0, -slope.y));
            vec3 eye = normalize(cameraPosition - vAt);
            float fresnel = 0.04 + 0.96 * pow(1.0 - max(dot(eye, n), 0.0), 4.0);
            vec3 bounce = reflect(-eye, n);
            vec3 sky = mix(vec3(0.72, 0.6, 0.46), vec3(0.1, 0.27, 0.55), smoothstep(0.0, 0.6, bounce.y));
            vec3 colour = mix(vec3(0.028, 0.075, 0.055), sky, fresnel);
            colour += vec3(3.0, 2.1, 1.1) * pow(max(dot(bounce, sun), 0.0), 220.0);
            gl_FragColor = vec4(colour, 0.93);
            #include <colorspace_fragment>
            #include <fog_fragment>
          }`,
      }),
    [],
  );
  useEffect(() => () => material.dispose(), [material]);
  useFrame(({ clock }) => {
    if (mesh.current) (mesh.current.material as THREE.ShaderMaterial).uniforms.time.value = clock.elapsedTime;
  });
  return <mesh ref={mesh} geometry={geometry} material={material} />;
}

/** Dry leaves and motes of dust on the breeze, in a box that follows the camera. */
export function Drift({ count }: { count: number }) {
  const points = useRef<THREE.Points>(null);
  const geometry = useMemo(() => {
    const random = seeded(97);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(Array.from({ length: count * 3 }, random), 3));
    return g;
  }, [count]);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { time: { value: 0 } },
        vertexShader: `uniform float time; varying float vLeaf; varying float vTurn;
          void main() {
            vec3 box = vec3(36.0, 9.0, 36.0);
            vec3 drift = vec3(time * (0.5 + position.y), -time * (0.18 + position.x * 0.25), time * 0.3 + sin(time + position.z * 40.0) * 0.6);
            vec3 at = mod(position * box + drift - cameraPosition + box * 0.5, box) - box * 0.5 + cameraPosition;
            vec4 seen = viewMatrix * vec4(at, 1.0);
            gl_Position = projectionMatrix * seen;
            vLeaf = step(0.82, fract(position.x * 91.7));
            vTurn = time * 2.0 + position.z * 60.0;
            gl_PointSize = mix(2.0, 11.0, vLeaf) * min(10.0 / -seen.z, 2.0);
          }`,
        fragmentShader: `varying float vLeaf; varying float vTurn;
          void main() {
            vec2 p = gl_PointCoord - 0.5;
            p = mat2(cos(vTurn), -sin(vTurn), sin(vTurn), cos(vTurn)) * p;
            if (length(p * vec2(1.0, mix(1.0, 2.4, vLeaf))) > 0.5) discard;
            gl_FragColor = vLeaf > 0.5 ? vec4(0.34, 0.2, 0.05, 0.95) : vec4(1.0, 0.82, 0.55, 0.28);
            #include <colorspace_fragment>
          }`,
      }),
    [],
  );
  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );
  useFrame(({ clock }) => {
    if (points.current) (points.current.material as THREE.ShaderMaterial).uniforms.time.value = clock.elapsedTime;
  });
  return <points ref={points} geometry={geometry} material={material} frustumCulled={false} />;
}

/** Shafts of light from the sun, then a film-like grade and a soft vignette. */
const GRADE = {
  uniforms: { tDiffuse: { value: null }, sunAt: { value: new THREE.Vector2() }, shafts: { value: 0 } },
  vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 sunAt; uniform float shafts; varying vec2 vUv;
    void main() {
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      // A small glow round whatever is very bright.
      vec3 glowing = vec3(0.0);
      for (int i = 0; i < 6; i++) {
        float a = float(i) * 1.047;
        glowing += max(texture2D(tDiffuse, vUv + vec2(cos(a), sin(a)) * vec2(0.006, 0.01)).rgb - 1.1, 0.0);
      }
      c += glowing * 0.07;
      if (shafts > 0.001) {
        vec2 stride = (sunAt - vUv) / 14.0;
        vec2 p = vUv;
        float glow = 0.0, fade = 1.0;
        for (int i = 0; i < 14; i++) {
          p += stride;
          vec3 s = texture2D(tDiffuse, clamp(p, 0.0, 1.0)).rgb;
          glow += max(dot(s, vec3(0.3, 0.6, 0.1)) - 0.72, 0.0) * fade;
          fade *= 0.93;
        }
        c += vec3(1.0, 0.72, 0.42) * glow * shafts * 0.045;
      }
      float light = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(light), c, 1.08);
      c *= mix(vec3(0.99, 0.99, 1.01), vec3(1.05, 1.0, 0.93), smoothstep(0.05, 0.6, light));
      c = max((c - 0.18) * 1.07 + 0.16, 0.0);
      vec2 d = vUv - 0.5;
      c *= 1.0 - dot(d, d) * 0.42;
      gl_FragColor = vec4(c, 1.0);
    }`,
};

/** Takes over drawing while mounted; React Three Fiber draws by itself again afterwards. */
export function Finish() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const dpr = useThree((s) => s.viewport.dpr);
  // Held in a ref: its uniforms are written every frame.
  const chain = useRef<{ composer: EffectComposer; grade: ShaderPass } | null>(null);
  useEffect(() => {
    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 0 });
    const composer = new EffectComposer(gl, target);
    const grade = new ShaderPass(GRADE);
    // FXAA smooths the edges far more cheaply than multisampling the whole target.
    const passes = [new RenderPass(scene, camera), grade, new OutputPass(), new FXAAPass()];
    passes.forEach((pass) => composer.addPass(pass));
    chain.current = { composer, grade };
    return () => {
      chain.current = null;
      passes.forEach((pass) => pass.dispose());
      composer.dispose();
    };
  }, [gl, scene, camera]);
  useEffect(() => {
    // Beyond this the extra pixels cost much and show little.
    chain.current?.composer.setPixelRatio(Math.min(dpr, 1.25));
    chain.current?.composer.setSize(size.width, size.height);
  }, [size, dpr]);
  const sun = useRef(new THREE.Vector3());
  const ahead = useRef(new THREE.Vector3());
  useFrame(() => {
    const way = sun.current.set(...SUN_WAY).normalize();
    const facing = camera.getWorldDirection(ahead.current).dot(way);
    way.multiplyScalar(500).add(camera.position).project(camera);
    if (!chain.current) return;
    const pass = chain.current.grade;
    pass.uniforms.sunAt.value.set(way.x * 0.5 + 0.5, way.y * 0.5 + 0.5);
    pass.uniforms.shafts.value = THREE.MathUtils.smoothstep(facing, 0.25, 0.8);
    chain.current.composer.render();
  }, 1);
  return null;
}
