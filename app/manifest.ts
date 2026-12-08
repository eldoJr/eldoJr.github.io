import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "StudioBench — Eldo Jr.",
    short_name: "StudioBench",
    description: "Full-stack developer portfolio: selected work, a CMS-driven collection and a contact letter.",
    start_url: "/",
    display: "standalone",
    background_color: "#f1f1ee",
    theme_color: "#090909",
    icons: [
      { src: "/icon.svg", type: "image/svg+xml", sizes: "any" },
      { src: "/icons/icon-192.png", type: "image/png", sizes: "192x192", purpose: "any" },
      { src: "/icons/icon-512.png", type: "image/png", sizes: "512x512", purpose: "maskable" },
    ],
  };
}
