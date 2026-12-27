import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

type Vec3 = [number, number, number];

interface Transform {
  p?: Vec3;
  r?: Vec3;
  s?: Vec3 | number;
}

function matrixOf({ p = [0, 0, 0], r = [0, 0, 0], s = 1 }: Transform) {
  const scale = typeof s === "number" ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s);
  return new THREE.Matrix4().compose(
    new THREE.Vector3(...p),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)),
    scale,
  );
}

/**
 * Collects flat-shaded, vertex-coloured primitives and merges them into one
 * geometry, so the whole static village costs a single draw call.
 */
export class Builder {
  private parts: THREE.BufferGeometry[] = [];
  private stack: THREE.Matrix4[] = [new THREE.Matrix4()];

  private get matrix() {
    return this.stack[this.stack.length - 1];
  }

  /** Everything added inside `draw` is placed relative to this transform. */
  group(transform: Transform, draw: () => void) {
    this.stack.push(this.matrix.clone().multiply(matrixOf(transform)));
    draw();
    this.stack.pop();
  }

  /** World-space position of a local point in the current group. */
  worldPoint(p: Vec3): Vec3 {
    return new THREE.Vector3(...p).applyMatrix4(this.matrix).toArray();
  }

  add(source: THREE.BufferGeometry, color: string, transform: Transform = {}) {
    const geometry = source.index ? source.toNonIndexed() : source.clone();
    source.dispose();
    geometry.deleteAttribute("uv");
    geometry.applyMatrix4(this.matrix.clone().multiply(matrixOf(transform)));
    geometry.computeVertexNormals();

    const c = new THREE.Color(color);
    const count = geometry.attributes.position.count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) colors.set([c.r, c.g, c.b], i * 3);
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    this.parts.push(geometry);
  }

  box(size: Vec3, color: string, transform: Transform = {}) {
    this.add(new THREE.BoxGeometry(...size), color, transform);
  }

  cylinder(top: number, bottom: number, height: number, color: string, transform: Transform = {}, segments = 8) {
    this.add(new THREE.CylinderGeometry(top, bottom, height, segments), color, transform);
  }

  cone(radius: number, height: number, color: string, transform: Transform = {}, segments = 8) {
    this.add(new THREE.ConeGeometry(radius, height, segments), color, transform);
  }

  blob(radius: number, color: string, transform: Transform = {}, detail = 0) {
    this.add(new THREE.IcosahedronGeometry(radius, detail), color, transform);
  }

  /** Limasan roof: rectangular base with a ridge along x. Origin at base centre. */
  roof(width: number, depth: number, height: number, ridge: number, color: string, transform: Transform = {}) {
    const w = width / 2;
    const d = depth / 2;
    const r = ridge / 2;
    const a: Vec3 = [-w, 0, d];
    const b: Vec3 = [w, 0, d];
    const c: Vec3 = [w, 0, -d];
    const e: Vec3 = [-w, 0, -d];
    const f: Vec3 = [-r, height, 0];
    const g: Vec3 = [r, height, 0];
    const triangles = [a, b, g, a, g, f, b, c, g, c, e, f, c, f, g, e, a, f, a, e, c, a, c, b];
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(triangles.flat(), 3));
    geometry.computeVertexNormals();
    this.add(geometry, color, transform);
  }

  /** Loose triangles, nine numbers each. */
  mesh(triangles: number[][], color: string, transform: Transform = {}) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(triangles.flat(), 3));
    this.add(geometry, color, transform);
  }

  build(): THREE.BufferGeometry {
    if (!this.parts.length) return new THREE.BufferGeometry();
    const merged = mergeGeometries(this.parts, false);
    this.parts.forEach((part) => part.dispose());
    this.parts = [];
    return merged;
  }
}

/** Small deterministic generator so the village looks the same on every visit. */
export function seeded(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
