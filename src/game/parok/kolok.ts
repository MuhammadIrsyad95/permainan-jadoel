/** The kolok: a broken piece of tile or ceramic, shaped roughly like a D. */
import * as THREE from "three";
import { KOLOK_COLORS, PAROK, type KolokColor } from "@/config/parok";
import { seeded } from "@/game/environment/builder";

/** Cuts every triangle into four. */
function subdivide(source: THREE.BufferGeometry) {
  const from = source.attributes.position;
  const out: number[] = [];
  const at = (i: number) => new THREE.Vector3().fromBufferAttribute(from, i);
  for (let i = 0; i < from.count; i += 3) {
    const [a, b, c] = [at(i), at(i + 1), at(i + 2)];
    const ab = a.clone().add(b).multiplyScalar(0.5);
    const bc = b.clone().add(c).multiplyScalar(0.5);
    const ca = c.clone().add(a).multiplyScalar(0.5);
    for (const v of [a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca]) out.push(v.x, v.y, v.z);
  }
  source.dispose();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(out, 3));
  return geometry;
}

/**
 * Flat side towards -z, round side towards +z, lying on the XZ plane and centred
 * on its own middle. About one unit of `scale` is the game radius.
 */
export function kolokGeometry(color: KolokColor): THREE.BufferGeometry {
  const random = seeded(311);
  const r = PAROK.kolok.radius;
  const chip = () => (random() - 0.5) * r * 0.11;

  const look = KOLOK_COLORS[color];
  // The broken outline: a straight fracture, then the back of the piece.
  const shape = new THREE.Shape();
  const points: [number, number][] = [];
  for (let i = 0; i <= 6; i++) points.push([-r + (i / 6) * 2 * r + chip() * 0.6, -r * 0.45 + chip() * 0.3]);
  if (look.outline === "genteng") {
    // A piece of roof tile: straight sides, roughly four cornered.
    for (const [x, y] of [[0.96, 0.1], [0.74, 0.72], [0.2, 0.8], [-0.35, 0.74], [-0.82, 0.62], [-0.97, 0.05]]) points.push([x * r + chip(), y * r + chip()]);
  } else {
    // A rounded back: the plain D, a shallow wide one, or one drawn to a point.
    const depth = look.outline === "lebar" ? 0.95 : look.outline === "runcing" ? 1.4 : 1.25;
    for (let i = 1; i < 14; i++) {
      const a = (i / 14) * Math.PI;
      const peak = look.outline === "runcing" ? Math.pow(Math.sin(a), 1.8) : Math.sin(a);
      points.push([Math.cos(a) * r + chip(), -r * 0.45 + peak * r * depth + chip()]);
    }
  }
  points.forEach(([x, y], i) => (i === 0 ? shape.moveTo(x, y) : shape.lineTo(x, y)));
  shape.closePath();

  const bevel = r * 0.07;
  const depth = PAROK.kolok.halfThickness * 2 - bevel * 2;
  const extruded = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, steps: 2 });
  let geometry: THREE.BufferGeometry = extruded.index ? extruded.toNonIndexed() : extruded;
  geometry.translate(0, -r * 0.12, -depth / 2);
  geometry.rotateX(Math.PI / 2);

  // A painted pattern needs more triangles than the flat faces have.
  if (look.pattern) geometry = subdivide(subdivide(subdivide(geometry)));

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
  const { base, dark, light } = look;
  const colors = new Float32Array(position.count * 3);
  // Nearly even glaze: strong differences between triangles would look like a cut gem.
  const glaze = new THREE.Color(base);
  const tones = [glaze, glaze, glaze.clone().lerp(new THREE.Color(dark), 0.2), glaze.clone().lerp(new THREE.Color(light), 0.15)];
  const ink = new THREE.Color(dark);
  const trim = new THREE.Color(light);
  const painted = (x: number, z: number) => {
    if (look.pattern === "belang") return Math.floor((x + z * 0.4) / (r * 0.28)) % 2 ? ink : glaze;
    // A flower in the middle and a ring round it.
    const d = Math.hypot(x, z - r * 0.05);
    const petal = r * (0.3 + 0.1 * Math.cos(Math.atan2(z, x) * 6));
    return d < r * 0.11 ? trim : d < petal ? ink : d > r * 0.56 && d < r * 0.68 ? ink : glaze;
  };
  const edge = new THREE.Color(base).lerp(new THREE.Color("#c99b76"), 0.55);
  for (let i = 0; i < position.count; i += 3) {
    const onFace = Math.abs(normal.getY(i)) > 0.85;
    const tone = !onFace ? edge : look.pattern ? painted((position.getX(i) + position.getX(i + 1) + position.getX(i + 2)) / 3, (position.getZ(i) + position.getZ(i + 1) + position.getZ(i + 2)) / 3) : tones[Math.floor(random() * tones.length)];
    for (let v = 0; v < 3; v++) colors.set([tone.r, tone.g, tone.b], (i + v) * 3);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return geometry;
}
