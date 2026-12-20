/**
 * Validates all content before it can ship (BR-19). Run in CI and locally:
 *   npm run validate:content
 * Errors fail the build; warnings are printed so placeholders are not forgotten.
 */
import { existsSync, statSync } from "node:fs";
import path from "node:path";
import { serialize } from "next-mdx-remote/serialize";
import { createFsContentRepository } from "../src/server/infrastructure/content/fs-content-repository";

const root = process.cwd();
const errors: string[] = [];
const warnings: string[] = [];

const STATIC_ROUTES = new Set(["/", "/projects", "/about", "/contact", "/privacy", "/resume.pdf"]);

async function main() {
  const repo = createFsContentRepository(root);

  const projects = await repo.listProjects(); // throws ContentError with file and field
  const { profile } = await repo.getProfile();
  const redirects = await repo.getRedirects();

  for (const p of projects) {
    // Compile the MDX now, so a syntax mistake fails here with the file name instead of
    // deep inside the production build.
    try {
      await serialize(p.body);
    } catch (e) {
      errors.push(`content/projects/${p.slug}.mdx: MDX does not compile: ${e instanceof Error ? e.message.split("\n")[0] : e}`);
    }
    if (p.cover && !existsSync(path.join(root, "public", p.cover.src))) {
      errors.push(`content/projects/${p.slug}.mdx: cover file not found at public${p.cover.src}`);
    }
  }

  // The portrait must exist and should not be huge (Next optimizes it, but the repository keeps the original).
  if (profile.photo) {
    const file = path.join(root, "public", profile.photo.src);
    if (!existsSync(file)) errors.push(`profile.yaml: photo file not found at public${profile.photo.src}`);
    else if (statSync(file).size > 1_500_000) warnings.push(`public${profile.photo.src} is over 1.5 MB; resize it to about 1600 pixels on the long side`);
  }

  // BR-12: a redirect must never shadow a live route.
  const live = new Set([
    ...STATIC_ROUTES,
    ...projects.filter((p) => p.status !== "draft").map((p) => `/projects/${p.slug}`),
  ]);
  for (const r of redirects) {
    if (live.has(r.from)) errors.push(`redirects.yaml: ${r.from} is a live page and cannot be redirected`);
    if (r.to.startsWith("/projects/") && !live.has(r.to)) {
      errors.push(`redirects.yaml: ${r.from} points to ${r.to}, which is not a live page`);
    }
  }

  // BR-13: the résumé and its date must move together.
  const hasResume = existsSync(path.join(root, "public", "resume.pdf"));
  if (hasResume && !profile.resumeUpdatedAt) errors.push("profile.yaml: resumeUpdatedAt is required because public/resume.pdf exists");
  if (!hasResume && profile.resumeUpdatedAt) warnings.push("profile.yaml: resumeUpdatedAt is set but public/resume.pdf is missing (the résumé link stays hidden)");
  if (!hasResume) warnings.push("public/resume.pdf not found: the résumé links are hidden until you add it");

  // Placeholders must not be forgotten.
  if (profile.email.endsWith("@example.com")) warnings.push("profile.yaml: email is still a placeholder (example.com)");
  if (projects.filter((p) => p.status === "published").length === 0) warnings.push("No published projects");

  for (const w of warnings) console.warn(`warning: ${w}`);
  if (errors.length > 0) {
    for (const e of errors) console.error(`error: ${e}`);
    process.exit(1);
  }
  console.log(`Content OK: ${projects.length} project(s), ${redirects.length} redirect(s), ${warnings.length} warning(s).`);
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
