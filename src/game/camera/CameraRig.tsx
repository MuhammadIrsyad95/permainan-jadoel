"use client";

import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";
import { controls, menuView } from "@/game/controls/controlState";
import { useGame } from "@/store/game";

/** Where the character preview stands on the "Karakter" screen. */
export const PREVIEW_SPOT: [number, number, number] = [0, 0, 4.4];

export function CameraRig() {
  const position = useRef(new THREE.Vector3(0, 5, 11));
  const lookAt = useRef(new THREE.Vector3(0, 0.8, 0));
  const goalPosition = useRef(new THREE.Vector3());
  const goalLookAt = useRef(new THREE.Vector3());
  const elapsed = useRef(0);

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    elapsed.current += delta;
    const { screen, phase, topView } = useGame.getState();
    const camera = state.camera as THREE.PerspectiveCamera;
    const aspect = state.size.width / state.size.height;
    const portrait = aspect < 1;
    const wide = portrait ? 1.25 : 1;
    let speed = 2.2;

    if (screen === "game") {
      const a = controls.standAngle;
      const dx = Math.sin(a);
      const dz = Math.cos(a);
      if (topView) {
        goalPosition.current.set(dx * 2.6, 11.5 * wide, dz * 2.6);
        goalLookAt.current.set(0, 0, 0);
      } else if (phase === "aim") {
        const back = (controls.standRadius + 3.9) * wide;
        goalPosition.current.set(dx * back, 5.6 * wide, dz * back);
        goalLookAt.current.set(dx * 0.9, 0, dz * 0.9);
      } else {
        // Rise a little to watch the marbles roll.
        goalPosition.current.set(dx * 8 * wide, 7.4 * wide, dz * 8 * wide);
        goalLookAt.current.set(0, 0, 0);
      }
      speed = 3.2;
    } else if (screen === "character") {
      const [x, , z] = PREVIEW_SPOT;
      goalPosition.current.set(x, 1.6, z + (portrait ? 4.8 : 3.3));
      // Shift the view so the character is not hidden behind the panel.
      goalLookAt.current.set(x + (portrait ? 0 : 0.75), portrait ? 0.15 : 0.85, z);
      speed = 3.5;
    } else {
      // The home screen can also be turned by dragging.
      const a = elapsed.current * 0.045 + (screen === "menu" ? menuView.spin : 0);
      if (screen === "menu") speed = 6;
      const radius = 11.5 * wide;
      goalPosition.current.set(Math.sin(a) * radius, 4.6, Math.cos(a) * radius);
      goalLookAt.current.set(0, 0.9, 0);
    }

    const k = 1 - Math.exp(-speed * delta);
    position.current.lerp(goalPosition.current, k);
    lookAt.current.lerp(goalLookAt.current, k);
    camera.position.copy(position.current);
    camera.lookAt(lookAt.current);

    const fov = portrait ? 58 : 44;
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
  });

  return null;
}
