/**
 * The village's own light version of the character: the same look as `Kid`, but
 * baked into vertex colours. A bystander is one draw call, the player seven.
 */
import * as THREE from "three";
import { OUTFITS, type CharacterLook } from "@/config/character";
import { Builder } from "@/game/environment/builder";

export type Pose = "stand" | "crouch" | "stepA" | "stepB" | "sit" | "ride";

const HAIR = "#1d1310";
const SANDAL = "#1e88e5";

const capsule = (b: Builder, radius: number, length: number, color: string, p: [number, number, number]) => b.add(new THREE.CapsuleGeometry(radius, length, 2, 7), color, { p });
const ball = (b: Builder, radius: number, color: string, p: [number, number, number], s: [number, number, number] = [1, 1, 1], around = 8) =>
  b.add(new THREE.SphereGeometry(radius, around, Math.max(5, around - 3)), color, { p, s });

/** Body and head, from the hips up. */
function trunk(b: Builder, look: CharacterLook) {
  const { shirt, bottom, trim } = OUTFITS[look.outfit];
  b.box([0.38, 0.17, 0.25], bottom);
  b.group({ p: [0, 0.06, 0] }, () => {
    capsule(b, 0.2, 0.16, shirt, [0, 0.23, 0]);
    if (look.outfit === "rudi") b.cylinder(0.212, 0.212, 0.1, trim, { p: [0, 0.09, 0] });
    else if (look.outfit === "kaos") b.cylinder(0.206, 0.206, 0.09, trim, { p: [0, 0.24, 0] });
    else b.cone(0.07, 0.24, trim, { p: [0, 0.27, 0.2], r: [Math.PI, 0, 0] }, 4);

    // A smaller head than in the other games, for a less doll-like figure.
    b.group({ p: [0, 0.54, 0], s: 0.78 }, () => {
      ball(b, 0.3, look.skin, [0, 0.22, 0], [1, 1, 1], 14);
      for (const side of [-1, 1]) {
        ball(b, 0.036, "#201512", [side * 0.105, 0.24, 0.277], [1, 1.35, 0.6], 6);
        ball(b, 0.052, "#e8806e", [side * 0.18, 0.15, 0.233], [1, 0.65, 0.4], 6);
        ball(b, 0.07, look.skin, [side * 0.295, 0.21, 0], [0.5, 1, 0.8], 6);
      }
      b.add(new THREE.TorusGeometry(0.062, 0.013, 4, 8, Math.PI), "#7a2f24", { p: [0, 0.13, 0.285], r: [0, 0, Math.PI] });
      b.add(new THREE.SphereGeometry(0.318, 14, 7, 0, Math.PI * 2, 0, Math.PI * 0.5), HAIR, { p: [0, 0.245, -0.012], r: [-0.42, 0, 0] });
      if (look.hair === "poni") for (const x of [-0.14, 0, 0.14]) ball(b, 0.1, HAIR, [x, 0.41, 0.22], [1.1, 0.75, 0.7], 6);
      if (look.hair === "kuncir")
        for (const side of [-1, 1]) {
          ball(b, 0.13, HAIR, [side * 0.33, 0.28, -0.08]);
          ball(b, 0.065, "#e53935", [side * 0.25, 0.3, -0.08], [1, 1, 1], 6);
        }
      if (look.hat === "peci") b.cylinder(0.2, 0.225, 0.14, "#151515", { p: [0, 0.51, -0.02], s: [1, 1, 1.12] }, 12);
      if (look.hat === "destar") {
        b.cylinder(0.235, 0.29, 0.13, trim, { p: [0, 0.45, -0.01], r: [-0.18, 0, 0] }, 12);
        b.cone(0.1, 0.22, trim, { p: [0.08, 0.56, 0.01], r: [0, 0, -0.45] }, 4);
      }
      if (look.hat === "topi") {
        b.add(new THREE.SphereGeometry(0.305, 14, 6, 0, Math.PI * 2, 0, Math.PI * 0.42), "#c62828", { p: [0, 0.41, 0] });
        b.box([0.3, 0.035, 0.24], "#c62828", { p: [0, 0.49, 0.3], r: [0.12, 0, 0] });
      }
    });
  });
}

function arm(b: Builder, look: CharacterLook) {
  capsule(b, 0.072, 0.09, OUTFITS[look.outfit].shirt, [0, -0.07, 0]);
  capsule(b, 0.05, 0.15, look.skin, [0, -0.23, 0]);
  ball(b, 0.065, look.skin, [0, -0.36, 0], [1, 1, 1], 6);
}
const thigh = (b: Builder, look: CharacterLook) => capsule(b, 0.085, 0.12, OUTFITS[look.outfit].bottom, [0, -0.11, 0]);
function shin(b: Builder, look: CharacterLook) {
  capsule(b, 0.065, 0.14, look.skin, [0, -0.1, 0]);
  b.box([0.14, 0.05, 0.25], SANDAL, { p: [0, -0.245, 0.05] });
  b.box([0.12, 0.07, 0.18], look.skin, { p: [0, -0.2, 0.04] });
}

const build = (draw: (b: Builder) => void) => {
  const b = new Builder();
  draw(b);
  return b.build();
};

/** Separate pieces, for someone whose limbs move. */
export function walkerParts(look: CharacterLook) {
  return {
    trunk: build((b) => trunk(b, look)),
    arm: build((b) => arm(b, look)),
    thigh: build((b) => thigh(b, look)),
    shin: build((b) => shin(b, look)),
  };
}
export type WalkerParts = ReturnType<typeof walkerParts>;

/** Someone standing or squatting about: one piece, with a soft patch under the feet. */
export function bystander(look: CharacterLook, pose: Pose) {
  const crouch = pose === "crouch";
  const seated = pose === "sit" || pose === "ride";
  const step = pose === "stepA" ? 1 : pose === "stepB" ? -1 : 0;
  /** Trunk lean, arm pitch, thigh pitch and knee bend of one side (-1 or 1). */
  const lean = crouch ? 0.4 : pose === "ride" ? 0.4 : step ? 0.06 : 0;
  const armAt = (side: number) => (crouch ? -1.1 : pose === "ride" ? -1.25 : pose === "sit" ? -0.5 : -step * side * 0.6);
  const thighAt = (side: number) => (crouch ? -1.4 : pose === "sit" ? -1.55 : pose === "ride" ? -1.05 + side * 0.25 : step * side * 0.55);
  const kneeAt = (side: number) => (crouch ? 2.2 : pose === "sit" ? 1.55 : pose === "ride" ? 1 : Math.max(0, -step * side) * 0.7);
  return build((b) => {
    if (!seated) b.cylinder(0.34, 0.34, 0.01, "#6c7442", { p: [0, 0.012, 0] }, 10);
    b.group({ p: [0, crouch ? 0.29 : pose === "ride" ? 0.98 : pose === "sit" ? 0.66 : 0.56, pose === "ride" ? -0.2 : 0] }, () => {
      b.group({ r: [lean, 0, 0] }, () => {
        trunk(b, look);
        for (const side of [-1, 1]) {
          b.group({ p: [side * 0.245, 0.43, 0], r: [armAt(side), 0, side * (crouch ? 0.12 : 0.18)] }, () => arm(b, look));
        }
      });
      for (const side of [-1, 1]) {
        b.group({ p: [side * 0.11, -0.02, 0], r: [thighAt(side), 0, crouch ? side * 0.12 : 0] }, () => {
          thigh(b, look);
          b.group({ p: [0, -0.26, 0], r: [kneeAt(side), 0, 0] }, () => shin(b, look));
        });
      }
    });
  });
}

function wheel(b: Builder, radius: number, tyre: number, x = 0, y = 0, z = 0) {
  b.add(new THREE.TorusGeometry(radius - tyre, tyre, 6, 14), "#1c1c1c", { p: [x, y, z], r: [0, Math.PI / 2, 0] });
  b.cylinder(radius * 0.42, radius * 0.42, tyre * 1.4, "#b8bcc0", { p: [x, y, z], r: [0, 0, Math.PI / 2] }, 8);
  for (const a of [0, Math.PI / 3, (2 * Math.PI) / 3]) b.box([0.025, (radius - tyre) * 1.9, 0.025], "#8a8f94", { p: [x, y, z], r: [a, 0, 0] });
}

/** Where each drivable vehicle's wheels sit, [x, y, z], and how big they are. */
export const WHEELS = {
  motor: { radius: 0.31, tyre: 0.07, at: [[0, 0.31, -0.56], [0, 0.31, 0.62]] },
  matic: { radius: 0.26, tyre: 0.085, at: [[0, 0.26, -0.52], [0, 0.26, 0.6]] },
  mobil: { radius: 0.34, tyre: 0.11, at: [[-0.73, 0.34, -1.02], [0.73, 0.34, -1.02], [-0.73, 0.34, 1.05], [0.73, 0.34, 1.05]] },
} as const;

/** One wheel, turning about x. */
export const wheelGeometry = (radius: number, tyre: number) => build((b) => wheel(b, radius, tyre));

const fitWheels = (b: Builder, kind: keyof typeof WHEELS) => {
  const { radius, tyre, at } = WHEELS[kind];
  for (const [x, y, z] of at) wheel(b, radius, tyre, x, y, z);
};

/** A village underbone (motor bebek), facing +z. */
export function motorGeometry(wheels = true) {
  return build((b) => {
    const paint = "#c62828";
    if (wheels) fitWheels(b, "motor");
    b.box([0.26, 0.24, 0.5], "#3b3f42", { p: [0, 0.38, 0.05] });
    b.box([0.3, 0.2, 0.8], paint, { p: [0, 0.6, -0.3] });
    b.box([0.28, 0.09, 0.68], "#1c1c1c", { p: [0, 0.74, -0.3] });
    b.box([0.34, 0.55, 0.12], paint, { p: [0, 0.66, 0.42], r: [-0.35, 0, 0] });
    b.box([0.24, 0.2, 0.22], paint, { p: [0, 0.98, 0.45] });
    b.box([0.16, 0.11, 0.04], "#fff3c4", { p: [0, 0.98, 0.57] });
    b.box([0.6, 0.05, 0.05], "#2b2b2b", { p: [0, 1.06, 0.36] });
    b.box([0.07, 0.72, 0.07], "#b8bcc0", { p: [0, 0.64, 0.56], r: [-0.3, 0, 0] });
    b.box([0.22, 0.05, 0.3], paint, { p: [0, 0.62, 0.66] });
    b.box([0.09, 0.09, 0.62], "#9aa0a2", { p: [0.17, 0.3, -0.42] });
    b.box([0.18, 0.1, 0.05], "#ff5a4a", { p: [0, 0.66, -0.72] });
    b.box([0.22, 0.12, 0.02], "#1c1c1c", { p: [0, 0.5, -0.76] });
  });
}

/** An automatic scooter (motor matic): flat floor, full front shield, small wheels. */
export function maticGeometry(wheels = true) {
  return build((b) => {
    const paint = "#2f4f9e";
    if (wheels) fitWheels(b, "matic");
    b.box([0.34, 0.07, 0.56], "#2b2b2b", { p: [0, 0.34, 0.12] });
    b.box([0.36, 0.36, 0.66], paint, { p: [0, 0.54, -0.42] });
    b.box([0.3, 0.1, 0.72], "#1c1c1c", { p: [0, 0.77, -0.36] });
    b.box([0.42, 0.7, 0.1], paint, { p: [0, 0.68, 0.46], r: [-0.22, 0, 0] });
    b.box([0.26, 0.22, 0.2], paint, { p: [0, 1.05, 0.4] });
    b.box([0.2, 0.09, 0.04], "#fff3c4", { p: [0, 1.05, 0.51] });
    b.box([0.6, 0.05, 0.05], "#2b2b2b", { p: [0, 1.13, 0.34] });
    b.box([0.2, 0.06, 0.34], paint, { p: [0, 0.56, 0.62] });
    b.box([0.2, 0.1, 0.05], "#ff5a4a", { p: [0, 0.64, -0.77] });
  });
}

/** A small old pick-up of a car, facing +z. */
export function carGeometry(wheels = true) {
  return build((b) => {
    const paint = "#2f6f8f";
    const glass = "#2d424d";
    if (wheels) fitWheels(b, "mobil");
    b.box([1.34, 0.5, 3.2], paint, { p: [0, 0.66, 0] });
    b.box([1.44, 0.62, 1.7], paint, { p: [0, 1.16, -0.25] });
    b.box([1.38, 0.1, 1.55], "#eae6da", { p: [0, 1.52, -0.25] });
    b.box([1.3, 0.4, 0.06], glass, { p: [0, 1.22, 0.62], r: [-0.22, 0, 0] });
    b.box([1.3, 0.36, 0.05], glass, { p: [0, 1.2, -1.11] });
    for (const x of [-0.725, 0.725]) {
      for (const z of [-0.65, 0.18]) b.box([0.03, 0.34, 0.66], glass, { p: [x, 1.22, z] });
      for (const z of [-1.02, 1.05]) b.box([0.14, 0.14, 0.86], paint, { p: [x, 0.74, z] });
      b.box([0.32, 0.16, 0.05], "#fff3c4", { p: [x * 0.68, 0.7, 1.61] });
      b.box([0.26, 0.14, 0.05], "#d8382c", { p: [x * 0.72, 0.72, -1.61] });
    }
    b.box([1.56, 0.16, 0.14], "#b8bcc0", { p: [0, 0.46, 1.62] });
    b.box([1.56, 0.16, 0.14], "#b8bcc0", { p: [0, 0.46, -1.62] });
    b.box([0.5, 0.14, 0.04], "#1c1c1c", { p: [0, 0.64, 1.62] });
  });
}

/** A plain village bicycle, facing +z, wheels on the ground. */
export function bikeGeometry() {
  return build((b) => {
    const frame = "#1b6b4a";
    const tube = (from: [number, number], to: [number, number], color = frame, x = 0) => {
      const [dy, dz] = [to[0] - from[0], to[1] - from[1]];
      b.box([0.045, 0.045, Math.hypot(dy, dz)], color, { p: [x, (from[0] + to[0]) / 2, (from[1] + to[1]) / 2], r: [-Math.atan2(dy, dz), 0, 0] });
    };
    for (const z of [-0.52, 0.56]) {
      b.add(new THREE.TorusGeometry(0.31, 0.035, 5, 16), "#222222", { p: [0, 0.34, z], r: [0, Math.PI / 2, 0] });
      for (const a of [0, Math.PI / 3, (2 * Math.PI) / 3]) b.box([0.01, 0.6, 0.01], "#b8bcc0", { p: [0, 0.34, z], r: [a, 0, 0] });
    }
    // [height, forward] points of the frame.
    tube([0.34, -0.52], [0.34, -0.02]);
    tube([0.34, -0.02], [0.76, -0.2]);
    tube([0.34, -0.52], [0.7, -0.19]);
    tube([0.34, -0.02], [0.72, 0.36]);
    tube([0.7, -0.19], [0.72, 0.36]);
    tube([0.34, 0.56], [0.95, 0.36], "#b8bcc0");
    b.box([0.14, 0.06, 0.26], "#3a2415", { p: [0, 0.8, -0.22] });
    b.box([0.56, 0.045, 0.045], "#222222", { p: [0, 0.97, 0.35] });
    b.box([0.26, 0.04, 0.3], "#8a8f94", { p: [0, 0.68, -0.56] });
    b.box([0.3, 0.04, 0.06], "#222222", { p: [0, 0.33, -0.02] });
  });
}
