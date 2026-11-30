/**
 * Blocks casual cross-site browser requests. A missing Origin header is tolerated
 * (some tools omit it); the bot check and platform rate limit remain the real controls
 * (API.md KI-7). Same-host requests are always allowed so preview URLs work.
 */
export function isAllowedOrigin(req: Request, siteOrigin: string): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  let parsed: URL;
  try {
    parsed = new URL(origin);
  } catch {
    return false;
  }
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  return parsed.origin === siteOrigin || (host !== null && parsed.host === host);
}
