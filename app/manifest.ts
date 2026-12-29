import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "inloaddw",
    short_name: "inloaddw",
    description:
      "Download photos, reels and carousels from public Instagram posts.",
    start_url: "/",
    display: "standalone",
    background_color: "#ffc22e",
    theme_color: "#ffc22e",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    // Puts the installed app in Android's share sheet. Read in downloader.tsx.
    share_target: {
      action: "/",
      method: "GET",
      params: { title: "title", text: "text", url: "url" },
    },
  };
}
