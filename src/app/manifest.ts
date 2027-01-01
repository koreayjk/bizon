import type { MetadataRoute } from "next";
import { brand } from "@config/brand";

// PWA manifest. The icons are temporary: regenerate them with scripts/generate-icons.mjs once the logo is final.
// The file name has a dot, so the i18n proxy skips it (see the matcher in src/proxy.ts).
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: brand.name,
    short_name: brand.name,
    description: "Business network and marketplace",
    // /home sends signed-in people straight to the feed; signed-out people land on the login page.
    start_url: "/home",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: brand.backgroundColor,
    theme_color: brand.themeColor,
    categories: ["business"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
