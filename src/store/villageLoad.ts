/** How far the village has got in being made. Kept apart so the loading screen brings none of the village with it. */
import { create } from "zustand";

interface VillageLoad {
  /** 0..1, moved on as each stage begins. */
  at: number;
  step: string;
  /** The first frames have been drawn: the village may be shown. */
  done: boolean;
}

const START: VillageLoad = { at: 0.05, step: "Menuju kampung…", done: false };
export const useVillageLoad = create<VillageLoad>(() => START);
export const villageStage = (at: number, step: string) => useVillageLoad.setState({ at, step });
export const villageShown = () => useVillageLoad.setState({ at: 1, done: true });
export const villageLeft = () => useVillageLoad.setState(START);

/** Lets the browser paint the new message before the next long piece of work. */
const paint = () => new Promise<void>((done) => requestAnimationFrame(() => setTimeout(done)));

/** Fetches the village and makes what it needs, one stage at a time. */
export async function loadVillage() {
  villageStage(0.1, "Mengunduh kampung dan membentuk tanah…");
  await paint();
  const scene = await import("@/game/kampung/KampungScene");
  const { materialTextures } = await import("@/game/kampung/textures");
  villageStage(0.4, "Membuat tekstur dinding, atap, dan jalan…");
  await paint();
  materialTextures();
  villageStage(0.6, "Menyusun rumah, pohon, dan jalan…");
  await paint();
  scene.prepareVillage();
  villageStage(0.8, "Menyiapkan cahaya dan shader…");
  await paint();
  return scene;
}
