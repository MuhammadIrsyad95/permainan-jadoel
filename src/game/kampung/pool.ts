/**
 * One instanced mesh per kind of thing for the whole village. Each square keeps
 * its instances ready-packed; the squares in view are copied in when that set
 * changes, so draw calls do not grow with the size of the map.
 */
import * as THREE from "three";

export interface Piece {
  matrix: THREE.Matrix4;
  color: THREE.Color;
}

export interface Packed {
  count: number;
  matrices: Float32Array;
  colors: Float32Array;
}

export function pack(pieces: readonly Piece[]): Packed {
  const matrices = new Float32Array(pieces.length * 16);
  const colors = new Float32Array(pieces.length * 3);
  pieces.forEach((p, i) => {
    p.matrix.toArray(matrices, i * 16);
    p.color.toArray(colors, i * 3);
  });
  return { count: pieces.length, matrices, colors };
}

export function pool(geometry: THREE.BufferGeometry, material: THREE.Material, capacity: number) {
  const mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, capacity));
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, capacity) * 3), 3);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  // The squares are culled before they get here.
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.count = 0;
  return mesh;
}

export function fill(mesh: THREE.InstancedMesh, parts: readonly Packed[]) {
  const matrices = mesh.instanceMatrix.array as Float32Array;
  const colors = mesh.instanceColor!.array as Float32Array;
  let count = 0;
  for (const part of parts) {
    matrices.set(part.matrices, count * 16);
    colors.set(part.colors, count * 3);
    count += part.count;
  }
  mesh.count = count;
  mesh.visible = count > 0;
  mesh.instanceMatrix.needsUpdate = true;
  mesh.instanceColor!.needsUpdate = true;
}
