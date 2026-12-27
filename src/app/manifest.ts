import type { MetadataRoute } from "next";
import { getSetting } from "@/lib/settings";

export const dynamic = "force-dynamic";

/** সাইটটা ফোনে অ্যাপের মতো ইনস্টল করার তথ্য (নাম, আইকন, রং) */
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const g = await getSetting("general");
  return {
    id: "/",
    name: g.siteName,
    short_name: g.siteName,
    description: g.tagline,
    lang: "bn",
    start_url: "/",
    scope: "/",
    display: "standalone",
    theme_color: g.primaryColor,
    background_color: g.backgroundColor || "#ffffff",
    icons: [
      { src: "/brand/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/brand/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
