import { ARENA } from "@/config/arena";

/**
 * Values that change every frame. Kept outside React so that moving, aiming and
 * charging never trigger re-renders.
 */
export const controls = {
  /** Where the active character stands, in polar coordinates around the circle. */
  standAngle: 0,
  standRadius: 4.3,
  /** Aim relative to "straight at the centre", radians. */
  aimOffset: 0,
  power: 0,
  charging: false,
  /** A touch slingshot drag is in progress. */
  dragging: false,
  chargeTime: 0,
  /** Set for one frame when the player releases a shot. */
  fireRequested: false,
  /** Virtual joystick, -1..1 (x: right, y: forward). */
  joystick: { x: 0, y: 0 },
  keys: new Set<string>(),
  /** Frames per second, sampled by the scene. */
  fps: 0,
};

export function resetControls() {
  controls.standAngle = 0;
  controls.standRadius = 4.3;
  controls.joystick.x = 0;
  controls.joystick.y = 0;
  controls.keys.clear();
  resetAim();
}

export function resetAim() {
  controls.aimOffset = 0;
  cancelCharge();
}

export function startCharge() {
  controls.charging = true;
  controls.chargeTime = 0;
  controls.power = 0;
  controls.fireRequested = false;
}

export function cancelCharge() {
  controls.charging = false;
  controls.dragging = false;
  controls.power = 0;
  controls.fireRequested = false;
}

export function releaseCharge() {
  if (!controls.charging && !controls.dragging) return;
  controls.charging = false;
  controls.dragging = false;
  // A tap with no power is not a shot.
  if (controls.power > 0.04) controls.fireRequested = true;
  else controls.power = 0;
}

export function setAimOffset(offset: number) {
  const wrapped = Math.atan2(Math.sin(offset), Math.cos(offset));
  controls.aimOffset = Math.max(-ARENA.maxAimOffset, Math.min(ARENA.maxAimOffset, wrapped));
}

/** Heading that points from the standing spot straight at the circle centre. */
export const centreHeading = () => controls.standAngle + Math.PI;
export const aimHeading = () => centreHeading() + controls.aimOffset;
