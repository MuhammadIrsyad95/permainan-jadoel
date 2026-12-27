/**
 * INYIAK HARIMAU is played sideways on a phone. Fullscreen and the orientation lock are asked for from a tap;
 * where a browser has neither (iPhone Safari), the screen asks the player to turn the phone instead.
 */
type Lockable = ScreenOrientation & { lock?: (o: "landscape") => Promise<void> };

/** Only what was taken here is given back. */
let tookFullscreen = false;

export async function lockLandscape() {
  if (!window.matchMedia("(pointer: coarse)").matches) return;
  try {
    if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
      await document.documentElement.requestFullscreen({ navigationUI: "hide" });
      tookFullscreen = true;
    }
    await (screen.orientation as Lockable | undefined)?.lock?.("landscape");
  } catch {
    // Best effort: the turn-your-phone screen covers the rest.
  }
}

export function releaseLandscape() {
  try {
    screen.orientation?.unlock?.();
  } catch {
    // Nothing was locked.
  }
  if (tookFullscreen && document.fullscreenElement) void document.exitFullscreen().catch(() => {});
  tookFullscreen = false;
}
