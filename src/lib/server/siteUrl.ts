import "server-only";

/**
 * Public address of this deployment, without a trailing slash.
 * SITE_URL wins (custom domains); on Vercel the production domain is detected automatically.
 */
export function siteUrl(): string {
  const raw = process.env.SITE_URL?.trim() || process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim() || "http://localhost:3000";
  const url = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  return url.replace(/\/+$/, "");
}
