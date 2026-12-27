import * as THREE from "three";
import { Builder } from "@/game/environment/builder";

const made = (draw: (b: Builder) => void): THREE.BufferGeometry => {
  const b = new Builder();
  draw(b);
  return b.build();
};

/** Undergrowth and stones, wanted in any age. */
export function wildPieces() {
  const fern = made((b) => {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      b.group({ r: [0, a, 0] }, () => {
        b.cone(0.13, 0.72, i % 2 ? "#4c7d2c" : "#5f9436", { p: [0, 0.3, 0.24], r: [0.85 + (i % 3) * 0.18, 0, 0], s: [1, 1, 0.12] }, 4);
        b.cone(0.09, 0.42, "#6fa33e", { p: [0, 0.34, 0.6], r: [1.9, 0, 0], s: [1, 1, 0.12] }, 4);
      });
    }
  });
  const rock = made((b) => {
    b.blob(0.42, "#77736a", { p: [0, 0.14, 0], s: [1.25, 0.7, 1] }, 1);
    b.blob(0.22, "#66625a", { p: [0.42, 0.06, 0.2], s: [1, 0.7, 1.2] });
    b.blob(0.14, "#5f7a37", { p: [-0.12, 0.38, 0.05], s: [1.8, 0.35, 1.4] });
  });
  return { fern, rock };
}

