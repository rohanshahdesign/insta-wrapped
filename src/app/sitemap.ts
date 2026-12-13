import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/config/site";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return [
    { url: SITE_URL, lastModified: now, changeFrequency: "weekly", priority: 1 },
    { url: new URL("export", SITE_URL).toString(), lastModified: now, changeFrequency: "monthly", priority: 0.8 },
  ];
}
