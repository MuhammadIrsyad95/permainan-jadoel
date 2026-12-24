import { ARENA } from "@/config/arena";
import { STAGES, type Stage } from "@/config/stages";

/** How far the player has turned the village on the home screen, radians. */
export const menuView = { spin: 0 };

/**
 * Values that change every frame. Kept outside React so that moving, aiming and
 * charging never trigger re-renders.
 */
export const controls = {
  /** Where the active character stands, in polar coordinates around the circle. */
  standAngle: 0,
  standRadius: 4.3,
  /** Limits and ground of the field being played. */
  standMin: STAGES.halaman.standMin,
  standMax: STAGES.halaman.standMax,
  deceleration: STAGES.halaman.deceleration,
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
  /** Aiming time left before Magrib, milliseconds; 0 when no clock runs. */
  clockMs: 0,
  /** 0 = warm afternoon, 1 = Magrib. Drives the light and sky. */
  dusk: 0,
};

export function resetControls(stage: Stage = STAGES.halaman) {
  controls.standMin = stage.standMin;
  controls.standMax = stage.standMax;
  controls.deceleration = stage.deceleration;
  controls.standAngle = 0;
  controls.standRadius = stage.standMin + 0.6;
  controls.clockMs = 0;
  controls.dusk = 0;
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
