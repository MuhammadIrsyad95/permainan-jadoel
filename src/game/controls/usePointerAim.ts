"use client";

import { useThree } from "@react-three/fiber";
import { useEffect } from "react";
import * as THREE from "three";
import { unlockAudio } from "@/lib/audio";
import { useGame } from "@/store/game";
import {
  cancelCharge,
  centreHeading,
  controls,
  releaseCharge,
  setAimOffset,
  startCharge,
} from "./controlState";

/** True when the human player may aim right now. */
export function canHumanShoot() {
  const { screen, phase, paused, helpOpen, match, online } = useGame.getState();
  if (screen !== "game" || phase !== "aim" || paused || helpOpen) return false;
  // Online: only on our own seat's turn. Offline: seat 1 is the bot.
  if (online) return match.turn === online.seat;
  return !(match.mode === "versus" && match.turn === 1);
}

/**
 * Mouse: the marble aims at the cursor; hold to charge, release to shoot.
 * Touch: drag backwards like a slingshot; direction and length set aim and power.
 */
export function usePointerAim() {
  const gl = useThree((s) => s.gl);
  const camera = useThree((s) => s.camera);

  useEffect(() => {
    const element = gl.domElement;
    const raycaster = new THREE.Raycaster();
    const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.2);
    const point = new THREE.Vector3();
    let drag: { id: number; x: number; y: number } | null = null;

    const aimAtCursor = (event: PointerEvent) => {
      const rect = element.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        -((event.clientY - rect.top) / rect.height) * 2 + 1,
      );
      raycaster.setFromCamera(ndc, camera);
      if (!raycaster.ray.intersectPlane(ground, point)) return;
      const x = Math.sin(controls.standAngle) * controls.standRadius;
      const z = Math.cos(controls.standAngle) * controls.standRadius;
      setAimOffset(Math.atan2(point.x - x, point.z - z) - centreHeading());
    };

    const down = (event: PointerEvent) => {
      unlockAudio();
      if (!canHumanShoot()) return;
      if (event.pointerType === "mouse") {
        if (event.button === 2) return cancelCharge();
        if (event.button !== 0) return;
        aimAtCursor(event);
        startCharge();
      } else {
        if (drag) return;
        drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
        cancelCharge();
      }
      element.setPointerCapture(event.pointerId);
    };

    const move = (event: PointerEvent) => {
      if (!canHumanShoot()) return;
      if (event.pointerType === "mouse") {
        // A second button pressed during a hold arrives as pointermove, not pointerdown.
        if (event.buttons & 2) return cancelCharge();
        return aimAtCursor(event);
      }
      if (!drag || event.pointerId !== drag.id) return;
      const right = drag.x - event.clientX;
      const forward = event.clientY - drag.y;
      const length = Math.hypot(right, forward);
      if (length < 18) {
        cancelCharge();
        return;
      }
      // Screen-right is a clockwise turn, which lowers the heading.
      setAimOffset(-Math.atan2(right, forward));
      controls.dragging = true;
      controls.power = Math.min(1, (length - 18) / (Math.min(element.clientWidth, element.clientHeight) * 0.38));
    };

    const up = (event: PointerEvent) => {
      if (event.pointerType === "mouse") {
        if (event.button === 0) releaseCharge();
      } else if (drag && event.pointerId === drag.id) {
        drag = null;
        releaseCharge();
      }
    };

    const cancel = () => {
      drag = null;
      cancelCharge();
    };
    const menu = (event: Event) => event.preventDefault();

    element.addEventListener("pointerdown", down);
    element.addEventListener("pointermove", move);
    element.addEventListener("pointerup", up);
    element.addEventListener("pointercancel", cancel);
    element.addEventListener("contextmenu", menu);
    window.addEventListener("blur", cancel);
    return () => {
      element.removeEventListener("pointerdown", down);
      element.removeEventListener("pointermove", move);
      element.removeEventListener("pointerup", up);
      element.removeEventListener("pointercancel", cancel);
      element.removeEventListener("contextmenu", menu);
      window.removeEventListener("blur", cancel);
      cancel();
    };
  }, [gl, camera]);
}

