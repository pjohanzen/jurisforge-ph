import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "JurisForge PH",
    short_name: "JurisForge",
    description:
      "Timed Philippine Bar and law school ALAC essay workbench with judicial fact highlighting and examiner diagnostics.",
    start_url: "/",
    display: "standalone",
    orientation: "portrait-primary",
    background_color: "#F5F5F7",
    theme_color: "#0066CC",
    categories: ["education", "productivity"],
    icons: [
      {
        src: "/mascot/icons/codal-cat-32.png",
        sizes: "32x32",
        type: "image/png",
      },
      {
        src: "/mascot/icons/codal-cat-64.png",
        sizes: "64x64",
        type: "image/png",
      },
      {
        src: "/mascot/icons/codal-cat-128.png",
        sizes: "128x128",
        type: "image/png",
      },
      {
        src: "/mascot/png/idle.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
    ],
  };
}
