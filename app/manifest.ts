import type { MetadataRoute } from "next";
import { brand } from "@/lib/brand";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "XOOMOTION",
    short_name: "XOOMOTION",
    description: "Narrated explainer videos from a URL or a deck.",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#13288A",
    icons: [
      {
        src: brand.manifestIcon,
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
