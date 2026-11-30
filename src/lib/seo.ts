/** Canonical origin without a trailing slash. Safe to call at build time. */
export function siteUrl(): string {
  return (process.env.SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
}

/** Staging and preview deployments must never be indexed. */
export function isIndexable(): boolean {
  return (process.env.APP_ENV ?? "local") === "production";
}
