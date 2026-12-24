/** The human player's walking, aiming and charging; shared by offline and online Kelereng. */
import * as THREE from "three";
import { ARENA } from "@/config/arena";
import { controls } from "./controlState";

export const WALK_SPEED = 2.6;
const CHARGE_RATE = 0.9;

/** WASD / arrows / joystick: forward is towards the circle, sideways goes around it. */
function walk(delta: number) {
  if (controls.charging || controls.dragging) return false;
  const { keys, joystick } = controls;
  const has = (...codes: string[]) => (codes.some((c) => keys.has(c)) ? 1 : 0);
  let side = joystick.x + has("KeyD") - has("KeyA");
  let forward = joystick.y + has("KeyW", "ArrowUp") - has("KeyS", "ArrowDown");
  const length = Math.hypot(side, forward);
  if (length < 0.15) return false;
  if (length > 1) {
    side /= length;
    forward /= length;
  }
  controls.standAngle += (side * WALK_SPEED * delta) / controls.standRadius;
  controls.standRadius = THREE.MathUtils.clamp(
    controls.standRadius - forward * WALK_SPEED * delta,
    controls.standMin,
    controls.standMax,
  );
  controls.aimOffset = THREE.MathUtils.damp(controls.aimOffset, 0, 6, delta);
  return true;
}

function steer(delta: number) {
  const { keys } = controls;
  const turnLeft = keys.has("KeyQ") || keys.has("ArrowLeft");
  const turnRight = keys.has("KeyE") || keys.has("ArrowRight");
  const direction = (turnLeft ? 1 : 0) - (turnRight ? 1 : 0);
  if (direction !== 0) {
    controls.aimOffset = THREE.MathUtils.clamp(
      controls.aimOffset + direction * delta * 0.8,
      -ARENA.maxAimOffset,
      ARENA.maxAimOffset,
    );
  }
}

/** Returns true while the player is walking. */
export function updateLocalInput(delta: number): boolean {
  const walking = walk(delta);
  steer(delta);
  if (controls.charging) {
    controls.chargeTime += delta;
    // Ping-pong between 0 and 1.
    const phase = (controls.chargeTime * CHARGE_RATE) % 2;
    controls.power = phase <= 1 ? phase : 2 - phase;
  }
  return walking;
}
