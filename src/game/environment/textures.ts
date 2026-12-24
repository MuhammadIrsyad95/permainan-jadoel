import * as THREE from "three";
import type { MarbleLook } from "@/config/marbles";
import type { Shape } from "@/config/stages";
import { seeded } from "./builder";

function canvasTexture(width: number, height: number, paint: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext("2d")!);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function dirtTexture() {
  const texture = canvasTexture(512, 512, (ctx) => {
    const random = seeded(7);
    ctx.fillStyle = "#c2915c";
    ctx.fillRect(0, 0, 512, 512);
    const colors = ["#b5834f", "#cda06a", "#a9784a", "#d4ab77", "#bd8b55"];
    for (let i = 0; i < 5200; i++) {
      ctx.fillStyle = colors[Math.floor(random() * colors.length)];
      ctx.globalAlpha = 0.25 + random() * 0.5;
      ctx.beginPath();
      ctx.ellipse(random() * 512, random() * 512, 0.8 + random() * 3.2, 0.8 + random() * 2.4, random() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(24, 24);
  return texture;
}

/** Radial fade; used for soft shadows and the packed-earth patch. */
export function radialTexture(inner: string, outer: string, solid = 0.25) {
  return canvasTexture(128, 128, (ctx) => {
    const gradient = ctx.createRadialGradient(64, 64, 64 * solid, 64, 64, 64);
    gradient.addColorStop(0, inner);
    gradient.addColorStop(1, outer);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
  });
}

/** The boundary scratched with a stick. `size` is the plane width in units. */
export function boundaryTexture(shape: Shape, size: number) {
  return canvasTexture(1024, 1024, (ctx) => {
    const random = seeded(42);
    const scale = 1024 / size;
    const path: [number, number][] = [];
    if (shape.kind === "circle") {
      for (let i = 0; i < 180; i++) {
        const a = (i / 180) * Math.PI * 2;
        path.push([Math.cos(a) * shape.radius, Math.sin(a) * shape.radius]);
      }
    } else {
      shape.points.forEach(([x, z], i) => {
        const [nx, nz] = shape.points[(i + 1) % shape.points.length];
        for (let s = 0; s < 40; s++) path.push([x + ((nx - x) * s) / 40, z + ((nz - z) * s) / 40]);
      });
    }
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const [color, width, alpha] of [["#6b4524", 16, 0.55], ["#fff6df", 8, 0.95], ["#ffffff", 3, 0.8]] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      for (const [x, z] of path) {
        ctx.lineTo(512 + x * scale + (random() - 0.5) * 3.5, 512 + z * scale + (random() - 0.5) * 3.5);
      }
      ctx.closePath();
      ctx.stroke();
    }
  });
}

export function signTexture(text: string, width: number, height: number, background: string, color: string) {
  const w = 512;
  const h = Math.round((512 * height) / width);
  return canvasTexture(w, h, (ctx) => {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = color;
    ctx.lineWidth = 6;
    ctx.strokeRect(7, 7, w - 14, h - 14);
    ctx.fillStyle = color;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    let size = Math.round(h * 0.6);
    ctx.font = `900 ${size}px sans-serif`;
    while (size > 10 && ctx.measureText(text).width > w - 40) ctx.font = `900 ${--size}px sans-serif`;
    ctx.fillText(text, w / 2, h / 2 + 2);
  });
}

/** Glass marble with a coloured twist inside, so rolling is clearly visible. */
export function marbleTexture(look: MarbleLook) {
  return canvasTexture(256, 128, (ctx) => {
    ctx.fillStyle = look.base;
    ctx.fillRect(0, 0, 256, 128);
    const band = (color: string, offset: number, width: number) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      for (let x = -8; x <= 264; x += 4) {
        const y = 64 + Math.sin((x / 256) * Math.PI * 4 + offset) * 30;
        if (x === -8) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    };
    band(look.accent, 0, 26);
    band(look.swirl, 0.5, 12);
    band(look.accent, Math.PI, 14);
    band(look.swirl, Math.PI + 0.4, 5);
  });
}
