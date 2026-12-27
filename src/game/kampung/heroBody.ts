/**
 * The player's own body in the village: the same child as everywhere else (look from config/character), with natural
 * proportions (about six heads tall), smooth surfaces, a face, hands and feet. Bystanders stay the light version
 * (people.ts); only one of these is ever on screen.
 *
 * Every piece hangs from its joint at the origin and faces +z. Walker (KampungScene) puts them together.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { OUTFITS, type CharacterLook } from "@/config/character";

/** Joint places, shared with the animation. Hips stand HIP above the ground; the whole child is about 1.52 m. */
export const HERO = {
  hip: 0.74,
  shoulder: [0.163, 0.36] as const,
  elbow: -0.22,
  thigh: [0.083, -0.02] as const,
  knee: -0.36,
  neck: 0.43,
  /** Eye centres, from the neck joint. */
  eye: [0.047, 0.152, 0.124] as const,
  brow: [0.049, 0.188, 0.117] as const,
  claw: -0.29,
};

const HAIR = "#17100d";
const SANDAL = "#1e88e5";
const WHITE = "#f4f1ea";

type Vec3 = [number, number, number];
interface Place {
  p?: Vec3;
  r?: Vec3;
  s?: Vec3 | number;
}

/** Like the village's Builder, but keeps each shape's own normals, so round things stay round. */
export class Smooth {
  private parts: THREE.BufferGeometry[] = [];

  add(geometry: THREE.BufferGeometry, color: string | THREE.Color, { p = [0, 0, 0], r = [0, 0, 0], s = 1 }: Place = {}) {
    const scale = typeof s === "number" ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s);
    geometry.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), scale));
    geometry.deleteAttribute("uv");
    const c = new THREE.Color(color);
    const count = geometry.attributes.position.count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) colors.set([c.r, c.g, c.b], i * 3);
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    this.parts.push(geometry);
  }

  ball(radius: number, color: string | THREE.Color, place: Place, around = 16) {
    this.add(new THREE.SphereGeometry(radius, around, Math.max(6, Math.round(around * 0.7))), color, place);
  }

  /** A limb or finger from `top` downwards, thicker above than below, with rounded ends. */
  limb(top: number, bottom: number, length: number, color: string, { p = [0, 0, 0], r }: Place = {}, around = 14) {
    const points: THREE.Vector2[] = [];
    for (let i = 0; i <= 3; i++) {
      const a = (i / 3) * (Math.PI / 2);
      points.push(new THREE.Vector2(Math.sin(a) * bottom, -length - Math.cos(a) * bottom * 0.7));
    }
    points.push(new THREE.Vector2((top + bottom) * 0.53, -length * 0.45));
    for (let i = 3; i >= 0; i--) {
      const a = (i / 3) * (Math.PI / 2);
      points.push(new THREE.Vector2(Math.sin(a) * top, Math.cos(a) * top * 0.7));
    }
    this.add(new THREE.LatheGeometry(points, around), color, { p, r });
  }

  /** A body of revolution from [radius, height] pairs, flattened front to back. */
  turned(profile: [number, number][], color: string, depth = 0.7, place: Place = {}) {
    this.add(new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), 24), color, { s: [1, 1, depth], ...place });
  }

  build() {
    const merged = mergeGeometries(this.parts, false);
    this.parts.forEach((part) => part.dispose());
    return merged;
  }
}

const made = (draw: (b: Smooth) => void) => {
  const b = new Smooth();
  draw(b);
  return b.build();
};

const shade = (color: string, k: number) => new THREE.Color(color).multiplyScalar(k);

/** The pendekar's black silat clothes, with a maroon and gold sisampiang and deta. */
const SILAT = { cloth: "#1b181d", fold: "#2a262d", sash: "#6e1620", gold: "#c9962c" };

function silatTorso(b: Smooth, look: CharacterLook) {
  const { cloth, fold, sash, gold } = SILAT;
  b.turned([[0, -0.1], [0.09, -0.09], [0.132, -0.04], [0.126, 0.05], [0.12, 0.07]], cloth, 0.76);
  // The baju, loose and hanging over the waist.
  b.turned([[0.134, 0.02], [0.128, 0.08], [0.122, 0.13], [0.133, 0.21], [0.15, 0.29], [0.156, 0.34], [0.137, 0.387], [0.08, 0.418], [0.05, 0.428]], cloth, 0.72);
  for (const side of [-1, 1]) b.ball(0.066, cloth, { p: [side * 0.133, 0.357, 0], s: [1.15, 0.88, 0.98] });
  b.limb(0.043, 0.046, 0.05, look.skin, { p: [0, 0.466, 0] });
  // Open round neck with a stitched placket and its edge of gold thread.
  b.add(new THREE.TorusGeometry(0.052, 0.008, 8, 24), fold, { p: [0, 0.418, 0.002], r: [Math.PI / 2 + 0.16, 0, 0], s: [1, 0.86, 1] });
  b.add(new THREE.BoxGeometry(0.026, 0.14, 0.006), fold, { p: [0, 0.325, 0.108], r: [0.08, 0, 0] });
  for (const side of [-1, 1]) b.add(new THREE.BoxGeometry(0.003, 0.14, 0.007), gold, { p: [side * 0.014, 0.325, 0.109], r: [0.08, 0, 0] });
  // Sisampiang folded round the hips, its point hanging in front, and the cord that holds it.
  b.turned([[0.142, -0.075], [0.14, -0.02], [0.136, 0.06], [0.131, 0.085]], sash, 0.78);
  for (const y of [-0.066, -0.048]) b.turned([[0.143, y], [0.143, y + 0.008]], gold, 0.785);
  b.add(new THREE.ConeGeometry(0.075, 0.17, 4), sash, { p: [0.02, -0.14, 0.103], r: [Math.PI - 0.06, 0.78, 0], s: [1, 1, 0.16] });
  b.turned([[0.135, 0.072], [0.14, 0.085], [0.135, 0.098]], gold, 0.78);
  for (const side of [-1, 1]) b.limb(0.011, 0.007, 0.12, gold, { p: [-0.07 + side * 0.012, 0.075, 0.108], r: [-0.05, 0, side * 0.12] }, 8);
}

/** Galembong: very loose to the knee. */
function silatThigh(b: Smooth) {
  const { cloth, fold } = SILAT;
  b.limb(0.082, 0.07, 0.34, cloth, { p: [0, 0.01, 0] }, 18);
  b.ball(0.072, cloth, { p: [0, -0.17, 0], s: [1.05, 1.8, 1] });
  b.add(new THREE.BoxGeometry(0.008, 0.26, 0.008), fold, { p: [0, -0.17, 0.076] });
}

/** Gathered below the calf, then a dark sandal. */
function silatShin(b: Smooth, look: CharacterLook) {
  const { cloth, fold, gold } = SILAT;
  b.limb(0.062, 0.035, 0.24, cloth, {}, 16);
  b.add(new THREE.TorusGeometry(0.032, 0.008, 8, 18), fold, { p: [0, -0.255, 0], r: [Math.PI / 2, 0, 0] });
  b.add(new THREE.TorusGeometry(0.033, 0.0035, 6, 18), gold, { p: [0, -0.24, 0], r: [Math.PI / 2, 0, 0] });
  b.limb(0.027, 0.025, 0.05, look.skin, { p: [0, -0.26, 0] });
  foot(b, look.skin, "#3a2416");
}

/** Deta, the headcloth: a folded band with its peak to one side. */
function deta(b: Smooth) {
  const { cloth, gold } = SILAT;
  b.turned([[0.134, 0.205], [0.149, 0.222], [0.146, 0.262], [0.128, 0.285]], cloth, 1.02, { p: [0, 0, -0.008] });
  b.add(new THREE.TorusGeometry(0.147, 0.0045, 6, 40), gold, { p: [0, 0.226, -0.008], r: [Math.PI / 2, 0, 0], s: [1, 1.02, 1] });
  b.add(new THREE.ConeGeometry(0.05, 0.1, 4), cloth, { p: [0.062, 0.3, 0.05], r: [0.2, 0, -0.55], s: [1, 1, 0.5] });
  b.limb(0.018, 0.007, 0.1, cloth, { p: [-0.05, 0.22, -0.145], r: [0.25, 0, -0.3] }, 8);
}

/** Pelvis, chest and neck, from the hips up. */
function torso(b: Smooth, look: CharacterLook) {
  const { shirt, bottom, trim } = OUTFITS[look.outfit];
  // Shorts to the waist, a belt, then the shirt.
  b.turned([[0, -0.085], [0.085, -0.075], [0.128, -0.03], [0.122, 0.045], [0.117, 0.07]], bottom, 0.74);
  b.turned([[0.119, 0.05], [0.124, 0.058], [0.124, 0.082], [0.119, 0.09]], "#2a1d16", 0.74);
  b.turned([[0.116, 0.078], [0.114, 0.13], [0.126, 0.21], [0.143, 0.29], [0.15, 0.34], [0.132, 0.385], [0.078, 0.415], [0.048, 0.424]], shirt, 0.7);
  // Rounded shoulders, so the sleeves grow out of the shirt.
  for (const side of [-1, 1]) b.ball(0.062, shirt, { p: [side * 0.13, 0.358, 0], s: [1.15, 0.85, 0.95] });
  b.limb(0.043, 0.046, 0.05, look.skin, { p: [0, 0.466, 0] });
  // Collar, two flaps over the throat.
  for (const side of [-1, 1]) b.add(new THREE.BoxGeometry(0.062, 0.012, 0.05), shade(shirt, 0.9), { p: [side * 0.038, 0.411, 0.067], r: [0.45, side * 0.5, side * -0.35] });

  if (look.outfit === "rudi") {
    b.turned([[0.12, 0.07], [0.13, 0.09], [0.128, 0.13], [0.116, 0.145]], trim, 0.74);
  } else if (look.outfit === "kaos") {
    b.turned([[0.142, 0.235], [0.151, 0.27], [0.152, 0.3]], trim, 0.71);
  } else {
    // A button strip, the school tie (or scout scarf), a pocket and its badge.
    b.add(new THREE.BoxGeometry(0.022, 0.29, 0.008), shade(shirt, 0.92), { p: [0, 0.24, 0.096], r: [0.09, 0, 0] });
    for (const y of [0.13, 0.19, 0.25]) b.ball(0.0065, shade(shirt, 0.6), { p: [0, y, 0.084 + (y - 0.13) * 0.11] }, 6);
    b.ball(0.018, trim, { p: [0, 0.376, 0.096], s: [1, 0.85, 0.6] }, 8);
    b.add(new THREE.ConeGeometry(0.03, 0.17, 4), trim, { p: [0, 0.285, 0.111], r: [Math.PI + 0.07, 0, 0], s: [1, 1, 0.22] });
    b.add(new THREE.BoxGeometry(0.052, 0.05, 0.008), shade(shirt, 0.95), { p: [0.072, 0.285, 0.089], r: [0, 0.42, 0] });
    b.add(new THREE.BoxGeometry(0.024, 0.026, 0.006), look.outfit === "seragam" ? "#c8a12c" : trim, { p: [0.074, 0.287, 0.095], r: [0, 0.42, 0] });
  }
}

/** A head with the jaw drawn in, so it is not a ball. */
function skull(b: Smooth, color: string) {
  const g = new THREE.SphereGeometry(0.13, 32, 24);
  const at = g.attributes.position;
  for (let i = 0; i < at.count; i++) {
    const y = at.getY(i) / 0.13;
    const chin = Math.max(0, -y - 0.15);
    at.setXYZ(i, at.getX(i) * (1 - chin * 0.3), at.getY(i) * 1.08, at.getZ(i) * (1 - chin * 0.12));
  }
  g.computeVertexNormals();
  b.add(g, color, { p: [0, 0.14, 0] });
}

/** Short locks lying over the crown, the same every time. */
function locks(b: Smooth, long: boolean) {
  // Spread evenly by the golden angle, leaving the face and ears clear.
  for (let i = 0; i < 150; i++) {
    const y = 1 - (i / 150) * 1.5;
    const around = i * 2.39996;
    const flat = Math.sqrt(Math.max(0, 1 - y * y));
    const x = Math.cos(around) * flat;
    const z = Math.sin(around) * flat;
    if (z > 0.35 && y < 0.62) continue;
    if (y < 0.05 && z > -0.3) continue;
    const tone = shade(HAIR, 0.85 + ((i * 7) % 5) * 0.09);
    b.ball(0.028, tone, { p: [x * 0.128, 0.14 + y * 0.14, z * 0.128], r: [Math.asin(z) * 0.9, 0, -Math.asin(x) * 0.9], s: [0.85, long ? 0.55 : 0.4, 1.25] }, 6);
  }
}

function head(b: Smooth, look: CharacterLook, silat: boolean) {
  const skin = look.skin;
  skull(b, skin);
  const [ex, ey, ez] = HERO.eye;
  for (const side of [-1, 1]) {
    // Eye: white, brown iris, pupil and a spark of light, under a lid line.
    b.ball(0.024, WHITE, { p: [side * ex, ey, ez - 0.012], s: [1.05, 0.72, 0.55] });
    b.ball(0.013, "#4a2a18", { p: [side * ex, ey - 0.001, ez], s: [1, 1, 0.45] }, 12);
    b.ball(0.0068, "#0c0706", { p: [side * ex, ey - 0.001, ez + 0.0052], s: [1, 1, 0.45] }, 8);
    b.ball(0.0033, "#ffffff", { p: [side * ex + 0.005, ey + 0.005, ez + 0.0085] }, 6);
    b.add(new THREE.TorusGeometry(0.024, 0.0032, 6, 14, Math.PI * 0.8), "#2b1a12", { p: [side * ex, ey - 0.006, ez + 0.001], r: [0, side * 0.2, Math.PI * 0.1] });
    // Ear and its hollow.
    b.ball(0.032, skin, { p: [side * 0.128, 0.138, -0.004], s: [0.42, 1, 0.72] });
    b.ball(0.017, shade(skin, 0.75), { p: [side * 0.138, 0.136, 0.002], s: [0.3, 1, 0.65] }, 8);
    // A warm touch on the cheek.
    b.ball(0.026, new THREE.Color(skin).lerp(new THREE.Color("#c4564a"), 0.22), { p: [side * 0.067, 0.108, 0.1], s: [1, 0.7, 0.4] }, 10);
    // Nostril.
    b.ball(0.0085, shade(skin, 0.93), { p: [side * 0.009, 0.108, 0.127] }, 8);
  }
  b.limb(0.0065, 0.011, 0.033, skin, { p: [0, 0.15, 0.124], r: [-0.26, 0, 0] }, 10);
  // Lips, turned up a little at the corners.
  b.add(new THREE.TorusGeometry(0.031, 0.0052, 6, 16, Math.PI * 0.62), "#9c4a3c", { p: [0, 0.099, 0.114], r: [-0.25, 0, Math.PI * 1.19] });
  b.ball(0.012, "#b4634f", { p: [0, 0.067, 0.11], s: [1.6, 0.45, 0.5] }, 8);

  // The hair's base, tipped back off the forehead.
  b.add(new THREE.SphereGeometry(0.135, 28, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), HAIR, { p: [0, 0.147, -0.006], r: [-0.5, 0, 0], s: [1.01, 1.08, 1.01] });
  locks(b, look.hair !== "cepak");
  if (look.hair === "poni")
    for (let i = -3; i <= 3; i++) b.ball(0.03, HAIR, { p: [i * 0.027, 0.238 - Math.abs(i) * 0.004, 0.104 - Math.abs(i) * 0.008], r: [0.5, 0, i * -0.14], s: [0.6, 1.25, 0.5] }, 8);
  if (look.hair === "kuncir")
    for (const side of [-1, 1]) {
      b.ball(0.02, "#e53935", { p: [side * 0.128, 0.185, -0.055] }, 8);
      b.limb(0.038, 0.012, 0.11, HAIR, { p: [side * 0.15, 0.175, -0.062], r: [0, 0, side * 0.45] }, 10);
    }

  if (silat && look.hat === "polos") deta(b);
  if (look.hat === "peci") b.turned([[0.127, 0.238], [0.116, 0.315], [0.095, 0.33], [0, 0.335]], "#141414", 1.08, { p: [0, -0.004, -0.008] });
  if (look.hat === "destar") {
    const { trim } = OUTFITS[look.outfit];
    b.turned([[0.13, 0.215], [0.155, 0.245], [0.146, 0.285], [0.09, 0.3]], trim, 1, { p: [0, 0, -0.008] });
    b.add(new THREE.ConeGeometry(0.05, 0.11, 4), trim, { p: [0.05, 0.33, 0], r: [0, 0, -0.45] });
  }
  if (look.hat === "topi") {
    b.add(new THREE.SphereGeometry(0.143, 24, 8, 0, Math.PI * 2, 0, Math.PI * 0.42), "#c62828", { p: [0, 0.18, -0.006], s: [1, 1.12, 1] });
    b.add(new THREE.CylinderGeometry(0.085, 0.085, 0.012, 20, 1, false, -Math.PI / 2, Math.PI), "#b71c1c", { p: [0, 0.228, 0.115], r: [0.14, 0, 0], s: [1, 1, 1.15] });
  }
}

/** Short sleeve and upper arm, from the shoulder to the elbow. */
function upperArm(b: Smooth, look: CharacterLook) {
  const { shirt } = OUTFITS[look.outfit];
  b.limb(0.049, 0.042, 0.115, shirt);
  b.add(new THREE.TorusGeometry(0.041, 0.006, 6, 16), shade(shirt, 0.88), { p: [0, -0.125, 0], r: [Math.PI / 2, 0, 0] });
  b.limb(0.032, 0.029, 0.1, look.skin, { p: [0, -0.12, 0] });
}

/** Forearm and hand, from the elbow down. */
function lowerArm(b: Smooth, look: CharacterLook) {
  const skin = look.skin;
  b.limb(0.03, 0.022, 0.18, skin);
  // Palm, four fingers a little curled, and the thumb to the front.
  b.ball(0.031, skin, { p: [0, -0.212, 0], s: [0.55, 1.15, 0.95] }, 12);
  for (let i = 0; i < 4; i++) b.limb(0.0085, 0.0065, i === 0 || i === 3 ? 0.03 : 0.038, skin, { p: [0, -0.238, 0.021 - i * 0.014], r: [0, 0, 0.18] }, 8);
  b.limb(0.01, 0.0072, 0.028, skin, { p: [0, -0.205, 0.028], r: [-0.55, 0, 0] }, 8);
}

/** Shorts leg and knee, from the hip. */
function upperLeg(b: Smooth, look: CharacterLook) {
  const { bottom } = OUTFITS[look.outfit];
  b.limb(0.07, 0.056, 0.23, bottom);
  b.add(new THREE.TorusGeometry(0.055, 0.0065, 6, 18), shade(bottom, 0.82), { p: [0, -0.243, 0], r: [Math.PI / 2, 0, 0] });
  b.limb(0.047, 0.036, 0.13, look.skin, { p: [0, -0.23, 0] });
}

/** Shin and foot in its flip-flop, from the knee. The sole ends 0.36 below the knee. */
function lowerLeg(b: Smooth, look: CharacterLook) {
  const skin = look.skin;
  b.limb(0.039, 0.025, 0.29, skin);
  b.ball(0.04, skin, { p: [0, -0.085, -0.008], s: [0.85, 2, 0.9] });
  foot(b, skin, SANDAL);
}

function foot(b: Smooth, skin: string, sandal: string) {
  b.ball(0.04, skin, { p: [0, -0.323, 0.03], s: [0.95, 0.62, 1.8] }, 14);
  for (let i = 0; i < 4; i++) b.ball(0.0115 - i * 0.0012, skin, { p: [-0.022 + i * 0.015, -0.334, 0.1 - i * 0.004], s: [0.9, 0.8, 1.2] }, 8);
  b.add(new THREE.CapsuleGeometry(0.046, 0.1, 3, 14), sandal, { p: [0, -0.352, 0.03], r: [Math.PI / 2, 0, 0], s: [1, 1, 0.3] });
  for (const side of [-1, 1]) b.add(new THREE.CylinderGeometry(0.0055, 0.0055, 0.085, 6), shade(sandal, 0.7), { p: [side * 0.021, -0.301, 0.055], r: [Math.PI / 2 - 0.1, side * -0.55, 0] });
}

/** `silat`: the pendekar's own clothes; otherwise whatever outfit has been put on in the village. */
export function heroParts(look: CharacterLook, silat: boolean) {
  return {
    torso: made((b) => (silat ? silatTorso : torso)(b, look)),
    head: made((b) => head(b, look, silat)),
    arm: made((b) => {
      if (!silat) return upperArm(b, look);
      b.limb(0.056, 0.044, 0.215, SILAT.cloth, {}, 16);
    }),
    forearm: made((b) => {
      lowerArm(b, look);
      if (!silat) return;
      b.limb(0.045, 0.031, 0.15, SILAT.cloth, {}, 16);
      b.add(new THREE.TorusGeometry(0.03, 0.006, 8, 18), SILAT.gold, { p: [0, -0.165, 0], r: [Math.PI / 2, 0, 0] });
    }),
    thigh: made((b) => (silat ? silatThigh(b) : upperLeg(b, look))),
    shin: made((b) => (silat ? silatShin : lowerLeg)(b, look)),
    /** Closed eyelid, placed at an eye. */
    lid: made((b) => {
      b.ball(0.026, look.skin, { s: [1.1, 0.8, 0.62] }, 12);
      b.add(new THREE.BoxGeometry(0.04, 0.003, 0.004), "#2b1a12", { p: [0, -0.006, 0.0165] });
    }),
    brow: made((b) => b.add(new THREE.CapsuleGeometry(0.0052, 0.037, 3, 8), HAIR, { r: [0, 0, Math.PI / 2], s: [1, 0.9, 0.7] })),
  };
}
export type HeroParts = ReturnType<typeof heroParts>;

/** Cloth and skin under the evening sun, with a warm edge of light that lifts the child off the background. */
export function heroMaterial() {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.68, metalness: 0 });
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <emissivemap_fragment>",
      `#include <emissivemap_fragment>
      float edge = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
      totalEmissiveRadiance += (diffuseColor.rgb * 0.8 + 0.12) * vec3(1.0, 0.62, 0.3) * edge * 0.55;`,
    );
  };
  material.customProgramCacheKey = () => "hero-rim";
  return material;
}
