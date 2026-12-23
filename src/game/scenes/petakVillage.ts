/** Builds the Petak Umpet village from the same data the server collides against. */
import { Builder, seeded } from "@/game/environment/builder";
import { OBSTACLES, PETAK_MAP, type Obstacle } from "@/shared/petak/map";

const WOOD = "#8a5a34";
const WOOD_DARK = "#5d3a22";
const BAMBOO = "#c9a15a";
const WALLS = ["#e9d8a6", "#bcd9c4", "#f1c9a0"];
const ROOFS = ["#c4572f", "#a8432a", "#b9502c"];

export function buildPetakVillage() {
  const b = new Builder();
  const random = seeded(2001);
  let houses = 0;

  const draw = (o: Obstacle) => {
    const w = o.shape === "box" ? o.w : o.r * 2;
    const d = o.shape === "box" ? o.d : o.r * 2;
    switch (o.kind) {
      case "house":
      case "warung": {
        const i = houses++ % 3;
        const wall = o.kind === "warung" ? "#4f9d8f" : WALLS[i];
        const body = o.height - 1.1;
        b.box([w, body, d], wall, { p: [0, body / 2, 0] });
        b.box([w + 0.1, 0.25, d + 0.1], "#9b948a", { p: [0, 0.12, 0] });
        b.roof(w + 0.5, d + 0.5, 1.3, Math.max(0.6, w - d + 0.8), ROOFS[i], { p: [0, body, 0] });
        // Door and windows on the sides facing the camera and the base.
        const front = o.z < 0 ? d / 2 + 0.02 : -d / 2 - 0.02;
        b.box([0.9, 1.5, 0.08], WOOD_DARK, { p: [0, 0.95, front] });
        for (const x of [-w / 3, w / 3]) b.box([0.8, 0.7, 0.08], "#3c4f66", { p: [x, 1.4, front] });
        if (o.kind === "warung") {
          for (let k = 0; k < 8; k++) {
            b.box([w / 8, 0.06, 0.8], k % 2 ? "#ffffff" : "#e53935", {
              p: [-w / 2 + (k + 0.5) * (w / 8), body - 0.1, front + Math.sign(front) * 0.35],
              r: [Math.sign(front) * 0.3, 0, 0],
            });
          }
        }
        break;
      }
      case "ronda": {
        for (const x of [-w / 2 + 0.15, w / 2 - 0.15]) {
          for (const z of [-d / 2 + 0.15, d / 2 - 0.15]) b.cylinder(0.11, 0.13, o.height, BAMBOO, { p: [x, o.height / 2, z] });
        }
        b.box([w, 1, d], WOOD, { p: [0, 0.5, 0] });
        b.roof(w + 0.6, d + 0.6, 1, w * 0.3, "#8d5a2b", { p: [0, o.height, 0] });
        break;
      }
      case "fence": {
        const along = w > d;
        const length = along ? w : d;
        const count = Math.round(length / 0.32);
        for (let k = 0; k <= count; k++) {
          const t = -length / 2 + (k / count) * length;
          b.cylinder(0.11, 0.12, o.height + (k % 3) * 0.05, k % 2 ? BAMBOO : "#b98f4b", {
            p: [along ? t : 0, o.height / 2, along ? 0 : t],
          }, 6);
        }
        b.box([along ? length : 0.26, 0.1, along ? 0.26 : length], WOOD, { p: [0, o.height * 0.75, 0] });
        break;
      }
      case "crates": {
        const half = o.height / 2;
        for (const [x, y, size] of [[-w / 4, half / 2, 1], [w / 4, half / 2, 1], [-w / 8, half * 1.5, 0.9]]) {
          b.box([(w / 2) * size, half * size, d * size], "#b07d46", { p: [x, y, 0] });
          b.box([(w / 2) * size + 0.04, 0.08, d * size + 0.04], WOOD_DARK, { p: [x, y, 0] });
        }
        break;
      }
      case "cart": {
        // Gerobak bakso
        b.box([w, 0.8, d], "#2e7d6b", { p: [0, 0.8, 0] });
        b.box([w + 0.15, 0.1, d + 0.15], "#e53935", { p: [0, o.height + 0.25, 0] });
        for (const z of [-d / 2 + 0.15, d / 2 - 0.15]) b.box([0.08, 0.6, 0.08], WOOD_DARK, { p: [0, 1.4, z] });
        for (const x of [-w / 2, w / 2]) b.cylinder(0.35, 0.35, 0.12, "#2b2b2b", { p: [x, 0.35, 0.3], r: [0, 0, Math.PI / 2] }, 12);
        break;
      }
      case "well": {
        const r = w / 2;
        b.cylinder(r, r, o.height * 0.7, "#9b948a", { p: [0, o.height * 0.35, 0] }, 14);
        b.cylinder(r * 0.75, r * 0.75, 0.05, "#2f5d7c", { p: [0, o.height * 0.71, 0] }, 14);
        for (const x of [-r, r]) b.box([0.14, 1.5, 0.14], WOOD, { p: [x, 1.2, 0] });
        b.roof(r * 2.6, r * 1.8, 0.5, r, ROOFS[0], { p: [0, 1.9, 0] });
        break;
      }
      case "hay": {
        const r = w / 2;
        b.cylinder(r, r, o.height * 0.55, "#d8b04a", { p: [0, o.height * 0.27, 0] }, 12);
        b.cone(r * 1.05, o.height * 0.6, "#e6c25c", { p: [0, o.height * 0.83, 0] }, 12);
        break;
      }
      case "tree": {
        b.cylinder(w * 0.3, w / 2, 2.4, "#6d4a2f", { p: [0, 1.2, 0] });
        for (const [x, y, z, r] of [[0, 3.3, 0, 1.2], [0.8, 2.9, 0.2, 0.8], [-0.8, 3, -0.2, 0.85], [0, 4, 0, 0.75]]) {
          b.blob(r, random() > 0.5 ? "#2f7d32" : "#4c9a3a", { p: [x, y, z], r: [random(), random(), 0] }, 1);
        }
        break;
      }
      case "bush": {
        const r = w / 2;
        // Open in the middle so a hiding player is still visible from above to themselves.
        for (let k = 0; k < 9; k++) {
          const a = (k / 9) * Math.PI * 2;
          b.blob(r * 0.45, k % 2 ? "#4f9a3d" : "#3d8537", { p: [Math.sin(a) * r * 0.75, 0.45 + random() * 0.3, Math.cos(a) * r * 0.75] });
        }
        break;
      }
    }
  };

  for (const obstacle of OBSTACLES) b.group({ p: [obstacle.x, 0, obstacle.z] }, () => draw(obstacle));

  // Base pole with the flag
  b.cylinder(0.14, 0.18, 2.6, "#e8e8e8", { p: [0, 1.3, 0] });
  b.box([0.9, 0.3, 0.05], "#d32f2f", { p: [0.55, 2.45, 0] });
  b.box([0.9, 0.3, 0.05], "#fafafa", { p: [0.55, 2.15, 0] });

  // Border fence around the whole map
  const edge = PETAK_MAP.half + 0.3;
  for (let t = -edge; t <= edge; t += 0.7) {
    for (const [x, z] of [[t, -edge], [t, edge], [-edge, t], [edge, t]]) {
      b.cylinder(0.09, 0.1, 0.9, "#b98f4b", { p: [x, 0.45, z] }, 6);
    }
  }
  // Greenery beyond the border
  for (let i = 0; i < 90; i++) {
    const a = random() * Math.PI * 2;
    const r = 26 + random() * 14;
    const size = 1 + random() * 1.4;
    b.blob(size, i % 2 ? "#3f7f3a" : "#4d8c3f", { p: [Math.sin(a) * r, size * 0.8, Math.cos(a) * r] });
  }

  return b.build();
}
