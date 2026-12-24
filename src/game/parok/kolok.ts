/** The kolok: a broken piece of tile or ceramic, shaped roughly like a D. */
import * as THREE from "three";
import { KOLOK_COLORS, PAROK, type KolokColor } from "@/config/parok";
import { seeded } from "@/game/environment/builder";

/**
 * Flat side towards -z, round side towards +z, lying on the XZ plane and centred
 * on its own middle. About one unit of `scale` is the game radius.
 */
export function kolokGeometry(color: KolokColor): THREE.BufferGeometry {
  const random = seeded(311);
  const r = PAROK.kolok.radius;
  const chip = () => (random() - 0.5) * r * 0.11;

  // The broken outline: a straight fracture and a rounded back.
  const shape = new THREE.Shape();
  const points: [number, number][] = [];
  for (let i = 0; i <= 6; i++) points.push([-r + (i / 6) * 2 * r + chip() * 0.6, -r * 0.45 + chip() * 0.3]);
  for (let i = 1; i < 14; i++) {
    const a = (i / 14) * Math.PI;
    points.push([Math.cos(a) * r + chip(), -r * 0.45 + Math.sin(a) * r * 1.25 + chip()]);
  }
  points.forEach(([x, y], i) => (i === 0 ? shape.moveTo(x, y) : shape.lineTo(x, y)));
  shape.closePath();

  const bevel = r * 0.07;
  const depth = PAROK.kolok.halfThickness * 2 - bevel * 2;
  const extruded = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, steps: 2 });
  const geometry = extruded.index ? extruded.toNonIndexed() : extruded;
  geometry.translate(0, -r * 0.12, -depth / 2);
  geometry.rotateX(Math.PI / 2);

  // Roughen the surface. Corners shared by two faces move together, so no gaps open.
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const bump = Math.sin(x * 97.3 + z * 41.7) * Math.cos(z * 83.1 - x * 29.5);
    position.setY(i, y + bump * r * 0.008);
  }

  // Glaze on top and bottom, paler broken clay round the edge, with speckles.
  geometry.computeVertexNormals();
  const normal = geometry.attributes.normal;
  const { base, dark, light } = KOLOK_COLORS[color];
  const colors = new Float32Array(position.count * 3);
  // Nearly even glaze: strong differences between triangles would look like a cut gem.
  const glaze = new THREE.Color(base);
  const tones = [glaze, glaze, glaze.clone().lerp(new THREE.Color(dark), 0.2), glaze.clone().lerp(new THREE.Color(light), 0.15)];
  const edge = new THREE.Color(base).lerp(new THREE.Color("#c99b76"), 0.55);
  for (let i = 0; i < position.count; i += 3) {
    const onFace = Math.abs(normal.getY(i)) > 0.85;
    const tone = onFace ? tones[Math.floor(random() * tones.length)] : edge;
    for (let v = 0; v < 3; v++) colors.set([tone.r, tone.g, tone.b], (i + v) * 3);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return geometry;
}
