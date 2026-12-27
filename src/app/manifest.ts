import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Permainan Jadoel",
    short_name: "Jadoel",
    description: "Permainan Masa Kecil, Hidup Kembali. Termasuk INYIAK HARIMAU.",
    start_url: "/",
    display: "fullscreen",
    orientation: "landscape",
    background_color: "#ffd9a0",
    theme_color: "#f2761b",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
