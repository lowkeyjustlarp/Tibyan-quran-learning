import type { MetadataRoute } from "next";

/** Lets learners install TIBYAN to their phone's home screen. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "TIBYAN — Quran learning",
    short_name: "TIBYAN",
    description: "Understand the Quran. Remember it for life.",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#050f0b",
    theme_color: "#0a1b15",
    categories: ["education", "books"],
    icons: [
      { src: "/pwa-icon?size=192", sizes: "192x192", type: "image/png" },
      { src: "/pwa-icon?size=512", sizes: "512x512", type: "image/png" },
      { src: "/pwa-icon?size=512&maskable=1", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
