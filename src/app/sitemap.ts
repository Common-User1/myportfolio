import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/seo";
import { getContent } from "@/server/container";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const projects = await getContent().getPublishedProjects();
  return [
    { url: `${base}/` },
    { url: `${base}/projects` },
    { url: `${base}/about` },
    { url: `${base}/contact` },
    { url: `${base}/privacy` },
    ...projects.map((p) => ({ url: `${base}/projects/${p.slug}`, lastModified: p.publishedAt })),
  ];
}
