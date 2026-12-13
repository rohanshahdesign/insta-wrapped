import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Insta Wrapped",
    short_name: "Insta Wrapped",
    description: "Your Instagram year, wrapped. Made from your own Instagram data, right in your browser.",
    start_url: "/",
    display: "standalone",
    background_color: "#0b0908",
    theme_color: "#15110e",
    icons: [
      { src: "/icon.png", sizes: "512x512", type: "image/png" },
      { src: "/apple-icon.png", sizes: "180x180", type: "image/png" },
    ],
  };
}
