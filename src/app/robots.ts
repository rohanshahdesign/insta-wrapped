import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/config/site";

export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/ingest/"] }],
    sitemap: new URL("sitemap.xml", SITE_URL).toString(),
    host: SITE_URL.replace(/\/$/, ""),
  };
}
