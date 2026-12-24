import { Builder, seeded } from "./builder";
import { distantGadang, mountains, rangkiang, rumahGadang, sawah } from "./minang";

export interface Sign {
  text: string;
  position: [number, number, number];
  rotationY: number;
  width: number;
  height: number;
  background: string;
  color: string;
}

/** Soft dark patch on the ground under big objects (cheap ambient occlusion). */
export interface GroundShade {
  x: number;
  z: number;
  radius: number;
}

const WOOD = "#8a5a34";
const WOOD_DARK = "#5d3a22";
const BAMBOO = "#c9a15a";
const TERRACOTTA = "#c4572f";
const STONE = "#9b948a";

/** Rotation that makes a building at (x, z) face the playground. */
const facingCentre = (x: number, z: number) => Math.atan2(-x, -z);

export function buildVillage() {
  const b = new Builder();
  const random = seeded(1998);
  const signs: Sign[] = [];
  const shades: GroundShade[] = [];

  const at = (x: number, z: number, draw: () => void, rotationY = facingCentre(x, z)) =>
    b.group({ p: [x, 0, z], r: [0, rotationY, 0] }, draw);

  const sign = (
    text: string,
    local: [number, number, number],
    rotationY: number,
    width: number,
    height: number,
    background: string,
    color: string,
  ) => signs.push({ text, position: b.worldPoint(local), rotationY, width, height, background, color });

  const window_ = (x: number, y: number, z: number, shutter: string) => {
    b.box([1.02, 0.92, 0.06], WOOD_DARK, { p: [x, y, z] });
    b.box([0.84, 0.74, 0.08], "#3c4f66", { p: [x, y, z] });
    b.box([0.05, 0.74, 0.1], "#f3e3c0", { p: [x, y, z] });
    b.box([0.34, 0.86, 0.06], shutter, { p: [x - 0.68, y, z + 0.06], r: [0, -0.35, 0] });
    b.box([0.34, 0.86, 0.06], shutter, { p: [x + 0.68, y, z + 0.06], r: [0, 0.35, 0] });
  };

  const house = (x: number, z: number, wall: string, shutter: string, roofColor: string) => {
    shades.push({ x, z, radius: 4.6 });
    at(x, z, () => {
      b.box([5.4, 0.35, 4.2], STONE, { p: [0, 0.17, 0] });
      b.box([5, 2.2, 3.6], wall, { p: [0, 1.45, -0.1] });
      for (let i = -4; i <= 4; i++) b.box([0.05, 2.2, 0.04], WOOD, { p: [i * 0.6, 1.45, 1.71] });
      b.box([5.1, 0.14, 3.7], WOOD_DARK, { p: [0, 2.55, -0.1] });

      b.box([1, 1.65, 0.1], WOOD_DARK, { p: [0, 1.17, 1.72] });
      b.box([0.82, 1.5, 0.12], shutter, { p: [0, 1.12, 1.73] });
      b.blob(0.06, "#ffd54f", { p: [0.26, 1.1, 1.82] });
      window_(-1.65, 1.55, 1.73, shutter);
      window_(1.65, 1.55, 1.73, shutter);

      b.roof(6.4, 5, 1.7, 2.6, roofColor, { p: [0, 2.6, -0.1] });
      b.box([2.8, 0.18, 0.18], "#8e3a1f", { p: [0, 4.3, -0.1] });
      // Porch (teras)
      b.box([5.4, 0.2, 1.3], "#d9cbb0", { p: [0, 0.25, 2.55] });
      b.box([5.7, 0.12, 1.75], roofColor, { p: [0, 2.42, 2.45], r: [0.2, 0, 0] });
      for (const px of [-2.5, -0.95, 0.95, 2.5]) {
        b.cylinder(0.08, 0.1, 1.95, WOOD, { p: [px, 1.3, 3.05] });
        b.box([0.28, 0.14, 0.28], STONE, { p: [px, 0.42, 3.05] });
      }
      // Bamboo bench (amben)
      b.box([1.4, 0.1, 0.55], BAMBOO, { p: [1.8, 0.72, 2.35] });
      for (const [lx, lz] of [[1.2, 2.15], [2.4, 2.15], [1.2, 2.55], [2.4, 2.55]]) b.box([0.08, 0.35, 0.08], WOOD, { p: [lx, 0.52, lz] });
      // Plant pots
      for (const px of [-2.2, -1.6]) {
        b.cylinder(0.2, 0.14, 0.32, TERRACOTTA, { p: [px, 0.5, 2.85] });
        b.blob(0.27, "#3f8f3a", { p: [px, 0.82, 2.85] });
      }
    });
  };

  const warung = (x: number, z: number) => {
    shades.push({ x, z, radius: 3.4 });
    at(x, z, () => {
      b.box([3.8, 0.25, 2.8], STONE, { p: [0, 0.12, 0] });
      b.box([3.6, 2.3, 0.2], "#4f9d8f", { p: [0, 1.4, -1.2] });
      for (const side of [-1.7, 1.7]) b.box([0.2, 2.3, 2.4], "#4f9d8f", { p: [side, 1.4, -0.1] });
      b.box([3.6, 1, 0.3], WOOD, { p: [0, 0.75, 1.05] });
      b.box([3.8, 0.1, 0.55], WOOD_DARK, { p: [0, 1.29, 1.1] });
      b.roof(4.5, 3.4, 0.9, 2.4, TERRACOTTA, { p: [0, 2.55, -0.1] });
      // Striped awning
      for (let i = 0; i < 8; i++) {
        b.box([0.48, 0.06, 1], i % 2 ? "#ffffff" : "#e53935", { p: [-1.68 + i * 0.48, 2.3, 1.65], r: [0.32, 0, 0] });
      }
      // Shelves with goods
      for (const y of [1.55, 2]) {
        b.box([3.2, 0.06, 0.35], WOOD_DARK, { p: [0, y, -0.95] });
        for (let i = 0; i < 9; i++) {
          const color = ["#e53935", "#fdd835", "#1e88e5", "#43a047", "#fb8c00"][Math.floor(random() * 5)];
          b.box([0.2, 0.3, 0.2], color, { p: [-1.4 + i * 0.35, y + 0.18, -0.95] });
        }
      }
      // Kerupuk jars
      for (const px of [-1.3, -0.75]) {
        b.cylinder(0.2, 0.2, 0.42, "#f4d9a0", { p: [px, 1.55, 1.1] });
        b.cylinder(0.23, 0.23, 0.08, "#d32f2f", { p: [px, 1.8, 1.1] });
      }
      // Hanging sachets
      for (let i = 0; i < 7; i++) {
        b.box([0.14, 0.42, 0.02], ["#ffca28", "#ab47bc", "#26a69a"][i % 3], { p: [0.1 + i * 0.22, 2.02, 1.3] });
      }
      sign("LAPAU", [0, 3.0, 1.75], facingCentre(x, z), 3, 0.55, "#1b5e20", "#fff8e1");
    });
  };

  const posRonda = (x: number, z: number) => {
    shades.push({ x, z, radius: 2.8 });
    at(x, z, () => {
      for (const px of [-1.15, 1.15]) {
        for (const pz of [-0.95, 0.95]) b.cylinder(0.11, 0.13, 2.9, BAMBOO, { p: [px, 1.45, pz] });
      }
      b.box([2.6, 0.14, 2.2], WOOD, { p: [0, 0.75, 0] });
      b.box([2.4, 0.9, 0.1], BAMBOO, { p: [0, 1.25, -1] });
      for (const side of [-1.2, 1.2]) b.box([0.1, 0.7, 2], BAMBOO, { p: [side, 1.15, 0] });
      b.roof(3.5, 3.1, 1.2, 0.9, "#8d5a2b", { p: [0, 2.85, 0] });
      // Kentongan
      b.cylinder(0.17, 0.2, 0.9, WOOD_DARK, { p: [1.45, 1.85, 1] });
      b.box([0.07, 0.55, 0.06], "#2b1a10", { p: [1.45, 1.85, 1.19] });
      sign("POS RONDA", [0, 2.62, 1.12], facingCentre(x, z), 2, 0.45, "#fff3d6", "#5d3a22");
    });
  };

  const school = (x: number, z: number) => {
    shades.push({ x, z, radius: 6 });
    at(x, z, () => {
      b.box([9, 0.3, 4], STONE, { p: [0, 0.15, 0] });
      b.box([8.6, 2.4, 3], "#f2e7c9", { p: [0, 1.5, -0.3] });
      b.box([8.65, 0.7, 3.05], "#b23b3b", { p: [0, 0.65, -0.3] });
      for (const px of [-3.2, -1.6, 1.6, 3.2]) window_(px, 1.7, 1.24, "#6d4c41");
      b.box([1, 1.8, 0.1], WOOD_DARK, { p: [0, 1.2, 1.22] });
      b.roof(10, 4.6, 1.5, 6.8, "#a8432a", { p: [0, 2.7, -0.3] });
      sign("SD TANAH LAPANG", [0, 2.4, 1.6], facingCentre(x, z), 4.6, 0.66, "#ffffff", "#b71c1c");
      // Flag pole with Merah Putih
      b.cylinder(0.05, 0.07, 4.6, "#e8e8e8", { p: [5.6, 2.3, 2.4] });
      b.box([1.1, 0.36, 0.03], "#d32f2f", { p: [6.18, 4.35, 2.4] });
      b.box([1.1, 0.36, 0.03], "#fafafa", { p: [6.18, 3.99, 2.4] });
    });
  };

  const coconut = (x: number, z: number) => {
    shades.push({ x, z, radius: 1.3 });
    const height = 5 + random() * 2;
    const lean = (random() - 0.5) * 0.25;
    at(
      x,
      z,
      () => {
        const segments = 7;
        for (let i = 0; i < segments; i++) {
          const t = i / segments;
          b.cylinder(0.14 - t * 0.04, 0.18 - t * 0.04, height / segments + 0.08, i % 2 ? "#8d6a45" : "#7a5a3a", {
            p: [lean * t * t * height, t * height + height / segments / 2, 0],
            r: [0, 0, -lean * t * 1.6],
          });
        }
        b.group({ p: [lean * height, height + 0.1, 0] }, () => {
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2;
            b.group({ r: [0, a, 0] }, () => {
              b.box([0.55, 0.05, 1.2], "#3e8e41", { p: [0, 0.12, 0.6], r: [-0.18, 0, 0] });
              b.cone(0.3, 1.5, "#4aa04a", { p: [0, -0.12, 1.75], r: [Math.PI / 2 + 0.42, 0, 0], s: [1, 1, 0.12] }, 4);
            });
          }
          for (let i = 0; i < 3; i++) b.blob(0.2, "#7a9a2e", { p: [Math.sin(i * 2.1) * 0.22, -0.2, Math.cos(i * 2.1) * 0.22] });
        });
      },
      random() * Math.PI * 2,
    );
  };

  const mango = (x: number, z: number, size = 1) => {
    shades.push({ x, z, radius: 2.4 * size });
    at(x, z, () => {
      b.group({ s: size }, () => {
        b.cylinder(0.2, 0.34, 1.8, "#6d4a2f", { p: [0, 0.9, 0] });
        b.cylinder(0.08, 0.14, 1.1, "#6d4a2f", { p: [0.4, 1.9, 0], r: [0, 0, -0.75] });
        const leaves = ["#2f7d32", "#388e3c", "#4c9a3a"];
        const clumps: [number, number, number, number][] = [
          [0, 2.9, 0, 1.25], [0.95, 2.6, 0.2, 0.85], [-0.9, 2.65, -0.1, 0.9], [0.1, 2.7, 0.9, 0.8], [0, 3.6, -0.2, 0.85],
        ];
        clumps.forEach(([px, py, pz, r], i) => b.blob(r, leaves[i % 3], { p: [px, py, pz], r: [random(), random(), random()] }, 1));
        for (let i = 0; i < 7; i++) {
          const a = random() * Math.PI * 2;
          b.blob(0.11, random() > 0.5 ? "#c6c93a" : "#f2a93b", { p: [Math.sin(a) * 1.2, 2 + random() * 0.5, Math.cos(a) * 1.1], s: [1, 1.3, 1] });
        }
      });
    });
  };

  const banana = (x: number, z: number) => {
    shades.push({ x, z, radius: 1.1 });
    at(x, z, () => {
      b.cylinder(0.11, 0.17, 1.4, "#7c9a48", { p: [0, 0.7, 0] });
      for (let i = 0; i < 7; i++) {
        b.group({ p: [0, 1.35, 0], r: [0, i * 0.9 + random(), 0] }, () => {
          b.box([0.42, 0.03, 0.75], i % 2 ? "#5ba743" : "#6cba4c", { p: [0, 0.3, 0.3], r: [-0.8, 0, 0] });
          b.box([0.4, 0.03, 0.7], i % 2 ? "#5ba743" : "#6cba4c", { p: [0, 0.48, 0.91], r: [0.2, 0, 0] });
        });
      }
    });
  };

  /** Bamboo fence along an arc of the circle with the given radius. */
  const fence = (radius: number, from: number, to: number) => {
    const count = Math.round(((to - from) * radius) / 0.55);
    for (let i = 0; i <= count; i++) {
      const a = from + ((to - from) * i) / count;
      const x = Math.sin(a) * radius;
      const z = Math.cos(a) * radius;
      b.cylinder(0.055, 0.065, 0.75 + (i % 3) * 0.04, i % 2 ? BAMBOO : "#b98f4b", { p: [x, 0.38, z] }, 6);
      if (i < count) {
        const mid = a + (to - from) / count / 2;
        const length = ((to - from) / count) * radius;
        for (const y of [0.3, 0.58]) {
          b.box([length, 0.05, 0.05], WOOD, { p: [Math.sin(mid) * radius, y, Math.cos(mid) * radius], r: [0, mid, 0] });
        }
      }
    }
  };

  /** Places one of the Minangkabau buildings, turned towards the playground. */
  const minang = (x: number, z: number, draw: (b: Builder) => void, size: number, shade: number) => {
    shades.push({ x, z, radius: shade });
    at(x, z, () => b.group({ s: size }, () => draw(b)));
  };

  minang(2.5, -21, rumahGadang, 1, 7);
  minang(20, 9, rumahGadang, 0.72, 5);
  minang(-14, 16.5, rumahGadang, 0.78, 5.5);
  minang(-4.8, -16.5, rangkiang, 1, 1.8);
  minang(10.2, -17, rangkiang, 0.9, 1.6);
  house(2, 18, "#d8c3a5", "#558b2f", TERRACOTTA);
  warung(-8.5, -12.5);
  posRonda(13.2, -6.5);
  school(-18.5, -1);

  for (const [x, z] of [[-9.5, -20], [14, -18], [19, -2], [10, 15], [-19, 8], [-15, -13], [25, 2], [-5, 21]]) coconut(x, z);
  for (const [x, z, s] of [[11.5, 2.5, 1], [-12, -5.5, 1.1], [-5.5, 13.5, 0.9], [19, -11, 1.3], [-24, 10, 1.4]]) mango(x, z, s);
  for (const [x, z] of [[0.5, -12.5], [9, -12], [13, 12], [-13.5, 6], [-13, -10], [8, 13]]) banana(x, z);

  fence(10.6, 0.5, 1.25);
  fence(10.6, 1.9, 2.75);
  fence(10.6, 3.55, 4.25);
  fence(10.6, 5.0, 5.9);

  // Bushes and boulders scattered beyond the fence
  for (let i = 0; i < 70; i++) {
    const a = random() * Math.PI * 2;
    const r = 11.5 + random() * 3 + (i % 3) * 6;
    const x = Math.sin(a) * r;
    const z = Math.cos(a) * r;
    if (shades.some((s) => Math.hypot(s.x - x, s.z - z) < s.radius)) continue;
    if (i % 4 === 0) b.blob(0.25 + random() * 0.3, STONE, { p: [x, 0.12, z], r: [random(), random(), random()], s: [1, 0.65, 1] });
    else {
      const size = 0.3 + random() * 0.35;
      b.blob(size, i % 2 ? "#4f9a3d" : "#3d8537", { p: [x, size * 0.6, z], r: [0, random() * 3, 0] });
      if (i % 5 === 1) b.blob(0.09, "#ec407a", { p: [x, size * 1.45, z] });
    }
  }

  mountains(b);
  // Paddies ring the kampung, beyond the houses.
  const paddies: [number, number][] = [[0, -31], [32, 3], [-32, -8], [3, 34]];
  for (const [x, z] of paddies) at(x, z, () => sawah(b));
  // More gonjong roofs further off, so the kampung goes on beyond the trees.
  for (const [x, z, size] of [[-22, -33, 1], [19, -36, 1.15], [36, -12, 0.9], [-36, 8, 1], [27, 29, 0.9], [-20, 33, 1.05]]) {
    at(x, z, () => b.group({ s: size }, () => distantGadang(b)));
  }

  // Two ranges of hills, the farther one paler, for depth; then the forest line.
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + random() * 0.2;
    const r = 54 + random() * 5;
    b.blob(7 + random() * 4, i % 2 ? "#5f8f4c" : "#6b9c52", { p: [Math.sin(a) * r, -2.5, Math.cos(a) * r], s: [1.5, 0.6, 1.5] }, 1);
  }
  for (let i = 0; i < 14; i++) {
    const a = ((i + 0.5) / 14) * Math.PI * 2 + random() * 0.2;
    const r = 68 + random() * 5;
    b.blob(10 + random() * 5, i % 2 ? "#86a58a" : "#7b9a8d", { p: [Math.sin(a) * r, -3, Math.cos(a) * r], s: [1.4, 0.85, 1.4] }, 1);
  }
  for (let i = 0; i < 60; i++) {
    const a = random() * Math.PI * 2;
    const r = 28 + random() * 12;
    const size = 1 + random() * 1.3;
    // No trees standing in the paddies.
    if (paddies.some(([x, z]) => Math.hypot(Math.sin(a) * r - x, Math.cos(a) * r - z) < 13)) continue;
    b.cylinder(0.15, 0.2, size, "#6d4a2f", { p: [Math.sin(a) * r, size / 2, Math.cos(a) * r] }, 5);
    b.blob(size, i % 2 ? "#3f7f3a" : "#4d8c3f", { p: [Math.sin(a) * r, size * 1.6, Math.cos(a) * r] });
  }

  return { geometry: b.build(), signs, shades };
}
