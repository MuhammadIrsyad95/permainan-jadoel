/**
 * INYIAK HARIMAU's artwork. `inyiakArt.json` is written by `npm run aset:inyiak` (see docs/ASET_INYIAK.md);
 * a piece that is still `null` falls back to the placeholder.
 */
import raw from "./inyiakArt.json";

export interface Art {
  src: string;
  width: number;
  height: number;
}

export const INYIAK_ART = raw as unknown as Record<"coverLandscape" | "coverPortrait" | "logo" | "icon", Art | null>;
