import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "JurisForge PH",
    short_name: "JurisForge",
    description:
      "Timed Philippine Bar and law school essay practice with past Bar questions and ALAC feedback.",
    lang: "en-PH",
    // The Android app opens "/?source=twa" instead, set in its own Bubblewrap config.
    start_url: "/?source=pwa",
    scope: "/",
    display: "standalone",
    // A portrait lock would block the side-by-side exam layout on tablets.
    orientation: "any",
    background_color: "#F5F5F7",
    theme_color: "#F5F5F7",
    categories: ["education", "productivity"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Past Bar questions", url: "/subjects" },
      { name: "Practice Lab", url: "/practice-lab" },
    ],
  };
}
