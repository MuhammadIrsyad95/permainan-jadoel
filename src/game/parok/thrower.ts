/** The throwing child: arm poses, where the hand lets go, and the name tags. */
import * as THREE from "three";
import { PAROK } from "@/config/parok";

export const KID_SCALE = 0.75;
/** Right arm: resting with the shard ready, drawn fully back, letting go, following through. */
export const ARM = { ready: 0.15, back: 1.45, release: -0.75, follow: -1.5, spread: 0.38 };
/** Forward lean and hip height of the "throw" motion in the character. */
export const LEAN = 0.45;
const HIPS = 0.4;
/** Side-on, as for skimming a stone, so the throwing arm faces the camera. */
export const BODY_TURN = 0.85;
/** From the pinching hand to the middle of the shard, in the character's own units. */
export const GRIP_REACH = 0.13;

/** Where the middle of the held shard is at the instant of release, in the character's frame. */
const centre = new THREE.Vector3(0, -0.38, 0)
  .applyEuler(new THREE.Euler(ARM.release, 0, -ARM.spread))
  .add(new THREE.Vector3(-0.245, 0.37, 0))
  .applyEuler(new THREE.Euler(LEAN, 0, 0))
  .add(new THREE.Vector3(0, 0.06 + HIPS, GRIP_REACH));

/** Where to stand, relative to the release point, so the shard leaves from exactly there. */
export const STANCE: [number, number, number] = [-centre.x * KID_SCALE, PAROK.release.y - centre.y * KID_SCALE, -centre.z * KID_SCALE];

export function nameTexture(name: string, active: boolean): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 64;
  const g = canvas.getContext("2d")!;
  g.fillStyle = active ? "#f58a21" : "rgba(45,26,12,0.72)";
  g.beginPath();
  g.roundRect(4, 6, 248, 52, 26);
  g.fill();
  g.fillStyle = "#fff6df";
  g.font = "800 30px system-ui, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(name, 128, 34, 232);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
