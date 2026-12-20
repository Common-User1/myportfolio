import type { Metadata } from "next";
import localFont from "next/font/local";
import Script from "next/script";
import type { ReactNode } from "react";
import { RouteFocus } from "@/components/layout/route-focus";
import { ScrollReveal } from "@/components/layout/scroll-reveal";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader, type NavItem } from "@/components/layout/site-header";
import { SkipLink } from "@/components/layout/skip-link";
import { isIndexable, siteUrl } from "@/lib/seo";
import { resumeAvailable } from "@/lib/resume";
import { getContent } from "@/server/container";
import "./globals.css";

const geist = localFont({
  src: "./fonts/Geist-latin.woff2",
  variable: "--font-geist",
  display: "swap",
  weight: "100 900",
});
const geistMono = localFont({
  src: "./fonts/GeistMono-latin.woff2",
  variable: "--font-geist-mono",
  display: "swap",
  weight: "100 900",
});

function shorten(text: string, max = 155): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max).replace(/\s+\S*$/, "")}…`;
}

export async function generateMetadata(): Promise<Metadata> {
  const { profile } = await getContent().getProfile();
  const title = `${profile.name}: ${profile.headline}`;
  const description = shorten(profile.bio);
  return {
    metadataBase: new URL(siteUrl()),
    title: { default: title, template: `%s | ${profile.name}` },
    description,
    authors: [{ name: profile.name }],
    openGraph: { type: "website", siteName: profile.name, title, description, locale: "en" },
    twitter: { card: "summary_large_image", title, description },
    robots: isIndexable() ? { index: true, follow: true } : { index: false, follow: false },
  };
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const { profile } = await getContent().getProfile();
  const showResume = resumeAvailable();
  const nav: NavItem[] = [
    { href: "/projects", label: "Projects" },
    { href: "/about", label: "About" },
    { href: "/contact", label: "Contact" },
    ...(showResume ? [{ href: "/resume.pdf", label: "Résumé", newTab: true, button: true }] : []),
  ];
  return (
    <html lang="en" className={`${geist.variable} ${geistMono.variable}`} suppressHydrationWarning>
      <body>
        <Script src="/theme-init.js" strategy="beforeInteractive" />
        <SkipLink />
        <div className="bgfx" aria-hidden="true" />
        <SiteHeader name={profile.name} items={nav} />
        <main id="main">{children}</main>
        <SiteFooter profile={profile} showResume={showResume} />
        <RouteFocus />
        <ScrollReveal />
      </body>
    </html>
  );
}
