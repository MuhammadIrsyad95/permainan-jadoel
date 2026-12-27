/**
 * Trees grown in code for close viewing: tapering limbs that fork, and thousands
 * of separate leaves. No cut-out pictures. Farther off the lighter card crowns stand in.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { seeded } from "@/game/environment/builder";

const UP = new THREE.Vector3(0, 1, 0);

function painted(position: number[], normal: number[], color: number[]) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(color, 3));
  return geometry;
}

/** A round limb between two points, thinner at the far end. */
function limb(from: THREE.Vector3, to: THREE.Vector3, thick: number, thin: number, color: string, sides: number) {
  const along = to.clone().sub(from);
  const g = new THREE.CylinderGeometry(thin, thick, along.length(), sides, 1, true).toNonIndexed();
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, along.clone().normalize()));
  g.translate(from.x + along.x / 2, from.y + along.y / 2, from.z + along.z / 2);
  g.deleteAttribute("uv");
  const c = new THREE.Color(color);
  const n = g.attributes.position.count;
  g.setAttribute("color", new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => [c.r, c.g, c.b][i % 3] * (0.85 + ((i * 7) % 11) * 0.028)), 3));
  return g;
}

/** Separate leaves round a point: pointed blades, lit as parts of one rounded mass. */
function foliage(random: () => number, centre: THREE.Vector3, radius: number, count: number, length: number, width: number, tones: string[], droop = 0) {
  const [position, normal, color]: number[][] = [[], [], []];
  const [at, out, way, across] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const [a, y] = [random() * 6.283, random() * 2 - 1];
    const flat = Math.sqrt(1 - y * y);
    out.set(Math.cos(a) * flat, y * 0.7, Math.sin(a) * flat);
    const depth = 0.35 + 0.65 * Math.sqrt(random());
    at.copy(centre).addScaledVector(out, radius * depth);
    way.set(random() - 0.5, random() - 0.5 - droop, random() - 0.5).addScaledVector(out, 0.5).normalize();
    across.crossVectors(way, UP).normalize();
    const size = 0.75 + random() * 0.5;
    const tip = at.clone().addScaledVector(way, length * size);
    const waist = at.clone().addScaledVector(way, length * size * 0.45);
    const [l, r] = [waist.clone().addScaledVector(across, width * size), waist.clone().addScaledVector(across, -width * size)];
    // Leaves deep inside and underneath get less of the sky.
    c.set(tones[Math.floor(random() * tones.length)]).multiplyScalar((0.5 + 0.5 * depth) * (0.85 + 0.3 * Math.max(0, out.y + 0.3)));
    for (const p of [at, l, tip, at, tip, r]) {
      position.push(p.x, p.y, p.z);
      normal.push(out.x, out.y + 0.55, out.z);
      color.push(c.r, c.g, c.b);
    }
  }
  return painted(position, normal, color);
}

const merge = (parts: THREE.BufferGeometry[]) => {
  const all = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return all;
};

interface Habit {
  trunk: number;
  limbs: number;
  reach: number;
  lift: number;
  cluster: number;
  leaves: number;
  tones: string[];
}

/** A trunk that forks twice, with a mass of leaves at the end of every twig. */
function broadleaf(seed: number, habit: Habit) {
  const random = seeded(seed);
  const parts: THREE.BufferGeometry[] = [];
  const bark = "#5c4632";
  const foot = new THREE.Vector3();
  const knee = new THREE.Vector3(random() * 0.24 - 0.12, habit.trunk * 0.55, random() * 0.24 - 0.12);
  const fork = new THREE.Vector3(knee.x * 1.6, habit.trunk, knee.z * 1.6);
  parts.push(limb(foot, knee, 0.27, 0.19, bark, 8), limb(knee, fork, 0.19, 0.14, bark, 8));
  // Buttress roots.
  for (let i = 0; i < 4; i++) {
    const a = i * 1.57 + random();
    parts.push(limb(new THREE.Vector3(Math.cos(a) * 0.55, -0.1, Math.sin(a) * 0.55), new THREE.Vector3(0, 0.45, 0), 0.09, 0.05, bark, 5));
  }
  const clump = (p: THREE.Vector3, r: number) => parts.push(foliage(random, p, r, habit.leaves, 0.38, 0.1, habit.tones, 0.25));
  for (let i = 0; i < habit.limbs; i++) {
    const a = (i / habit.limbs) * 6.283 + random() * 0.8;
    const reach = habit.reach * (0.7 + random() * 0.55);
    const end = new THREE.Vector3(fork.x + Math.cos(a) * reach, fork.y + habit.lift * (0.45 + random() * 0.8), fork.z + Math.sin(a) * reach);
    const start = fork.clone().setY(fork.y - random() * 0.5);
    parts.push(limb(start, end, 0.11, 0.045, bark, 6));
    for (let k = 0; k < 2; k++) {
      const twig = start.clone().lerp(end, 0.5 + k * 0.22);
      const out = twig.clone().add(new THREE.Vector3(Math.cos(a + (k ? 1.3 : -1.3)) * reach * 0.42, 0.25 + random() * 0.6, Math.sin(a + (k ? 1.3 : -1.3)) * reach * 0.42));
      parts.push(limb(twig, out, 0.045, 0.012, bark, 4));
      clump(out, habit.cluster * (0.75 + random() * 0.35));
    }
    clump(end, habit.cluster);
  }
  const crown = fork.clone().setY(fork.y + habit.lift * 1.25);
  parts.push(limb(fork, crown, 0.12, 0.03, bark, 5));
  clump(crown, habit.cluster * 1.15);
  return merge(parts);
}

/** A clump of leaning culms with joints, and narrow hanging leaves up the top half. */
function clump() {
  const random = seeded(317);
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 11; i++) {
    const [x, z] = [(random() - 0.5) * 1.5, (random() - 0.5) * 1.5];
    const tall = 5 + random() * 3.2;
    const at = (t: number) => new THREE.Vector3(x + x * 1.7 * t * t, tall * t - t * t * t * 0.5, z + z * 1.7 * t * t);
    const tone = ["#8f9a3e", "#a6a94a", "#748a34"][i % 3];
    for (let s = 0; s < 6; s++) {
      parts.push(limb(at(s / 6), at((s + 1) / 6), 0.062 - s * 0.007, 0.055 - s * 0.007, tone, 5));
      parts.push(limb(at((s + 1) / 6).add(new THREE.Vector3(0, -0.025, 0)), at((s + 1) / 6).add(new THREE.Vector3(0, 0.025, 0)), 0.066 - s * 0.007, 0.066 - s * 0.007, "#c4bd74", 5));
    }
    for (let s = 0; s < 4; s++) parts.push(foliage(random, at(0.56 + s * 0.14), 0.62, 34, 0.42, 0.032, ["#6f9433", "#88a63c", "#557a2b"], 0.65));
  }
  return merge(parts);
}

export function nearPlants() {
  const green = ["#3f6b26", "#557f2c", "#6d9236", "#355a22"];
  return {
    crownA: broadleaf(11, { trunk: 2.1, limbs: 5, reach: 1.7, lift: 1.25, cluster: 0.82, leaves: 125, tones: green }),
    crownB: broadleaf(58, { trunk: 2.9, limbs: 4, reach: 1.0, lift: 1.7, cluster: 0.68, leaves: 115, tones: ["#56702a", "#728a33", "#8b9a3d", "#46601f"] }),
    clump: clump(),
    bush: merge([
      foliage(seeded(71), new THREE.Vector3(0, 0.34, 0), 0.48, 150, 0.19, 0.055, ["#47752b", "#5f8c32", "#74993a"]),
      foliage(seeded(72), new THREE.Vector3(0.34, 0.24, 0.14), 0.3, 55, 0.17, 0.05, ["#47752b", "#5f8c32"]),
    ]),
  };
}
