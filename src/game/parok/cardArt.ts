/**
 * The picture cards: six simple village drawings and one back, painted once into
 * a single small image, so every card shares one material.
 */
import * as THREE from "three";
import { PAROK } from "@/config/parok";
import { CARD_DESIGNS } from "@/shared/parok/cards";

const CELL_W = 96;
const CELL_H = 132;
const CELLS = CARD_DESIGNS + 1;

type Ctx = CanvasRenderingContext2D;

const circle = (ctx: Ctx, x: number, y: number, r: number, color: string) => {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
};
const shape = (ctx: Ctx, color: string, points: number[]) => {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
  ctx.closePath();
  ctx.fill();
};

/** Each draws around (0, 0) inside about 64×80. */
const PICTURES: readonly { sky: string; draw: (ctx: Ctx) => void }[] = [
  {
    // Layangan
    sky: "#9fd3f5",
    draw: (ctx) => {
      shape(ctx, "#e53935", [0, -36, 24, -8, 0, 24, -24, -8]);
      shape(ctx, "#fdd835", [0, -36, 24, -8, 0, -8]);
      shape(ctx, "#fdd835", [0, -8, -24, -8, 0, 24]);
      ctx.strokeStyle = "#5d3a22";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 24);
      ctx.quadraticCurveTo(16, 32, 0, 42);
      ctx.stroke();
    },
  },
  {
    // Rumah gadang
    sky: "#ffd48a",
    draw: (ctx) => {
      shape(ctx, "#3b302b", [-38, -30, -20, -4, 0, -10, 20, -4, 38, -30, 30, 4, -30, 4]);
      shape(ctx, "#8d4a2a", [-27, 4, 27, 4, 24, 26, -24, 26]);
      shape(ctx, "#4a2716", [-7, 10, 7, 10, 7, 26, -7, 26]);
      for (const x of [-20, -8, 6, 18]) shape(ctx, "#4a2716", [x, 26, x + 3, 26, x + 3, 36, x, 36]);
    },
  },
  {
    // Ikan
    sky: "#bfe8df",
    draw: (ctx) => {
      shape(ctx, "#ef6c00", [14, 0, 34, -18, 34, 18]);
      ctx.fillStyle = "#fb8c00";
      ctx.beginPath();
      ctx.ellipse(-4, 0, 27, 17, 0, 0, Math.PI * 2);
      ctx.fill();
      circle(ctx, -18, -5, 5, "#ffffff");
      circle(ctx, -18, -5, 2.5, "#222222");
    },
  },
  {
    // Ayam
    sky: "#d9efb4",
    draw: (ctx) => {
      circle(ctx, 0, 8, 22, "#ffffff");
      circle(ctx, -12, -18, 13, "#ffffff");
      shape(ctx, "#e53935", [-18, -28, -12, -38, -8, -29, -3, -36, -2, -26]);
      shape(ctx, "#ffa000", [-24, -18, -36, -14, -24, -10]);
      circle(ctx, -15, -20, 2.5, "#222222");
      shape(ctx, "#ffffff", [14, 0, 34, -20, 30, 10]);
      shape(ctx, "#ffa000", [-6, 29, -2, 29, -2, 41, -6, 41]);
      shape(ctx, "#ffa000", [6, 29, 10, 29, 10, 41, 6, 41]);
    },
  },
  {
    // Matahari
    sky: "#8fc7ee",
    draw: (ctx) => {
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const p = (r: number, d: number) => [Math.cos(a + d) * r, Math.sin(a + d) * r];
        shape(ctx, "#fb8c00", [...p(22, -0.2), ...p(37, 0), ...p(22, 0.2)]);
      }
      circle(ctx, 0, 0, 21, "#fdd835");
      circle(ctx, -7, -4, 3, "#5d3a22");
      circle(ctx, 7, -4, 3, "#5d3a22");
      ctx.strokeStyle = "#5d3a22";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 3, 9, 0.3, Math.PI - 0.3);
      ctx.stroke();
    },
  },
  {
    // Pohon kelapa
    sky: "#ffe6b0",
    draw: (ctx) => {
      shape(ctx, "#8d6e63", [-3, 38, 7, 38, 4, -14, -2, -14]);
      for (const [x, y] of [[-34, -6], [-24, -34], [24, -34], [34, -6], [0, -40]]) {
        shape(ctx, "#2e7d32", [0, -18, x * 0.55 - 6, y - 6, x, y + 8]);
        shape(ctx, "#43a047", [0, -18, x * 0.55 + 6, y - 8, x, y + 8]);
      }
      circle(ctx, -5, -12, 6, "#5d4037");
      circle(ctx, 6, -11, 6, "#5d4037");
    },
  },
];

function paint(ctx: Ctx) {
  for (let cell = 0; cell < CELLS; cell++) {
    const x = cell * CELL_W;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, 0, CELL_W, CELL_H);
    ctx.clip();
    ctx.fillStyle = "#fffdf5";
    ctx.fillRect(x, 0, CELL_W, CELL_H);
    const picture = PICTURES[cell];
    ctx.fillStyle = picture ? picture.sky : "#c62828";
    ctx.fillRect(x + 8, 8, CELL_W - 16, CELL_H - 16);
    ctx.translate(x + CELL_W / 2, CELL_H / 2);
    if (picture) picture.draw(ctx);
    else {
      shape(ctx, "#ffd54f", [0, -38, 26, 0, 0, 38, -26, 0]);
      shape(ctx, "#c62828", [0, -20, 13, 0, 0, 20, -13, 0]);
    }
    ctx.restore();
  }
}

export function cardAtlas() {
  const canvas = document.createElement("canvas");
  canvas.width = CELL_W * CELLS;
  canvas.height = CELL_H;
  paint(canvas.getContext("2d")!);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** Two faces: the picture upwards and the back downwards. */
export function cardGeometry(design: number) {
  const { halfW, halfH, thickness } = PAROK.card;
  const face = (cell: number, up: boolean) => {
    const plane = new THREE.PlaneGeometry(halfW * 2, halfH * 2);
    plane.rotateX(up ? -Math.PI / 2 : Math.PI / 2);
    plane.translate(0, (up ? 1 : -1) * (thickness / 2), 0);
    const uv = plane.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, (cell + uv.getX(i)) / CELLS);
    return plane;
  };
  const top = face(design, true).toNonIndexed();
  const bottom = face(CARD_DESIGNS, false).toNonIndexed();
  const geometry = new THREE.BufferGeometry();
  for (const name of ["position", "normal", "uv"] as const) {
    const a = top.attributes[name];
    const b = bottom.attributes[name];
    const data = new Float32Array(a.array.length + b.array.length);
    data.set(a.array as Float32Array);
    data.set(b.array as Float32Array, a.array.length);
    geometry.setAttribute(name, new THREE.BufferAttribute(data, a.itemSize));
  }
  top.dispose();
  bottom.dispose();
  return geometry;
}
