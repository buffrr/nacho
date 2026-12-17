import type { MetadataRoute } from "next";

const SITE = process.env.NACHO_SITE_URL ?? "https://nacho.io";

// Crawlers may index the marketing pages and public profiles, but not the
// signed-in app shell or the API.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/app", "/api/"] }],
    sitemap: `${SITE}/sitemap.xml`,
    host: SITE,
  };
}
