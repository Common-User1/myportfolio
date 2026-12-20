import { readFileSync } from "node:fs";
import path from "node:path";
import type { NextConfig } from "next";
import { parse } from "yaml";

const isProd = process.env.NODE_ENV === "production";
const staging = process.env.APP_ENV === "staging";

/**
 * CSP note (known issue, see DECISIONS_AND_CORRECTIONS.md): the framework injects small
 * inline bootstrap scripts, so script-src needs 'unsafe-inline' unless per-request nonces
 * are used, which would force every page to render dynamically. Tightening to nonces or
 * hashes is a tracked follow-up. Everything else is locked down.
 */
const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "frame-src https://challenges.cloudflare.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "upgrade-insecure-requests",
].join("; ");

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  ...(isProd
    ? [
        { key: "Content-Security-Policy", value: csp },
        { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
      ]
    : []),
  ...(staging ? [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] : []),
];

type RedirectRule = { from: string; to: string; permanent?: boolean };

function loadRedirects(): RedirectRule[] {
  try {
    const raw = readFileSync(path.join(process.cwd(), "content", "data", "redirects.yaml"), "utf8");
    const list = parse(raw) as RedirectRule[] | null;
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

const config: NextConfig = {
  poweredByHeader: false,
  images: { formats: ["image/avif", "image/webp"] },
  reactStrictMode: true,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  async redirects() {
    return loadRedirects().map((r) => ({
      source: r.from,
      destination: r.to,
      permanent: r.permanent ?? true,
    }));
  },
};

export default config;
