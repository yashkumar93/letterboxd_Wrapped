import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Letterboxd Wrapped · Your cinema year, unspooled",
    short_name: "Letterboxd Wrapped",
    start_url: "/",
    display: "standalone",
    background_color: "#101820",
    theme_color: "#101820",
    icons: [
      { src: "/credits-192.png", sizes: "192x192", type: "image/png" },
      { src: "/credits-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
