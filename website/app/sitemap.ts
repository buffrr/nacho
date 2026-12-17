import type { MetadataRoute } from "next";

const SITE = process.env.NACHO_SITE_URL ?? "https://nacho.io";

// The static, public marketing pages. Profiles (/<keyname>) aren't enumerable —
// there's no keyname directory to list — so they're reached via links/shares and
// their own OG metadata, not the sitemap.
export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const paths: Array<{ path: string; priority: number }> = [
    { path: "/", priority: 1 },
    { path: "/pricing", priority: 0.8 },
    { path: "/registry", priority: 0.5 },
    { path: "/privacy", priority: 0.3 },
    { path: "/terms", priority: 0.3 },
  ];
  return paths.map(({ path, priority }) => ({
    url: `${SITE}${path}`,
    lastModified: now,
    changeFrequency: "weekly",
    priority,
  }));
}
