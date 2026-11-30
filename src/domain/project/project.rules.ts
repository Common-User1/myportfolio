import { MAX_FEATURED, SLUG_PATTERN, type Project } from "./project.schema";

/** BR-01: only published projects are ever public. */
export function selectPublished(projects: readonly Project[]): Project[] {
  return projects
    .filter((p) => p.status === "published")
    .sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""));
}

/**
 * Home page selection: featured projects in their order, then the newest remaining
 * published projects, up to MAX_FEATURED. Never pads with placeholders: with one
 * project, one is returned.
 */
export function selectHomeProjects(projects: readonly Project[]): Project[] {
  const published = selectPublished(projects);
  const featured = published
    .filter((p) => p.featured)
    .sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
  const rest = published.filter((p) => !p.featured);
  return [...featured, ...rest].slice(0, MAX_FEATURED);
}

/** Cross-entity rules that a single file's schema cannot see. Returns human-readable problems. */
export function validateCollection(projects: readonly Project[]): string[] {
  const problems: string[] = [];
  const seen = new Set<string>();
  for (const p of projects) {
    if (!SLUG_PATTERN.test(p.slug) || p.slug.length < 3 || p.slug.length > 60) {
      problems.push(`${p.slug}: slug must be 3 to 60 lowercase letters, digits, and hyphens`);
    }
    if (seen.has(p.slug)) problems.push(`${p.slug}: duplicate slug`);
    seen.add(p.slug);
  }
  const featured = projects.filter((p) => p.featured);
  if (featured.length > MAX_FEATURED) {
    problems.push(`More than ${MAX_FEATURED} featured projects: ${featured.map((p) => p.slug).join(", ")}`);
  }
  const orders = new Map<number, string>();
  for (const p of featured) {
    if (p.order === undefined) continue;
    const other = orders.get(p.order);
    if (other) problems.push(`Featured order ${p.order} used by both ${other} and ${p.slug}`);
    orders.set(p.order, p.slug);
  }
  return problems;
}
