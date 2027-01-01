import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/server/siteUrl";

/** Public pages only: everything else is a learner's own workspace. */
export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl();
  const surahs = Array.from({ length: 114 }, (_, i) => `/quran/${i + 1}`);
  return ["/", "/about", "/privacy", "/contact", "/quran", "/mushaf", ...surahs].map((p) => ({ url: `${base}${p}` }));
}
