import * as THREE from "three";

const axis = new THREE.Vector3();

/** Moves a marble and spins it as if it had rolled there. */
export function roll(group: THREE.Group, x: number, y: number, z: number, radius: number) {
  const dx = x - group.position.x;
  const dz = z - group.position.z;
  const distance = Math.hypot(dx, dz);
  // A large jump is a reset, not rolling.
  if (distance > 0.0005 && distance < 1) group.rotateOnWorldAxis(axis.set(dz, 0, -dx).normalize(), distance / radius);
  group.position.set(x, y, z);
}
