import { promises as fs } from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { parse as parseYaml } from "yaml";
import type { z } from "zod";
import {
  EducationSchema,
  ExperienceSchema,
  ProfileSchema,
  RedirectsSchema,
  SkillsSchema,
  validateRedirects,
  type Redirect,
  type SiteProfile,
} from "@/domain/profile/profile.schema";
import { validateCollection } from "@/domain/project/project.rules";
import { ProjectFrontmatterSchema, type Project } from "@/domain/project/project.schema";
import type { ContentRepository } from "../../application/ports/content-repository";

/** Invalid content must fail loudly and precisely (file and field), so it can never ship. */
export class ContentError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ContentError";
  }
}

const formatIssues = (file: string, error: z.ZodError) =>
  `${file}:\n` + error.issues.map((i) => `  - ${i.path.join(".") || "(root)"}: ${i.message}`).join("\n");

/** Reads content from the repository's files. The source of truth is Git, not a database. */
export function createFsContentRepository(root: string): ContentRepository {
  const dataDir = path.join(root, "content", "data");
  const projectsDir = path.join(root, "content", "projects");
  let projectsCache: Promise<Project[]> | undefined;

  async function readYaml<S extends z.ZodType>(file: string, schema: S, required: boolean): Promise<z.output<S>> {
    let raw: string;
    try {
      raw = await fs.readFile(path.join(dataDir, file), "utf8");
    } catch {
      if (required) throw new ContentError(`content/data/${file}: file is required`);
      raw = "";
    }
    const parsed = schema.safeParse(raw.trim() === "" ? undefined : parseYaml(raw));
    if (!parsed.success) throw new ContentError(formatIssues(`content/data/${file}`, parsed.error));
    return parsed.data;
  }

  async function loadProjects(): Promise<Project[]> {
    let files: string[] = [];
    try {
      files = (await fs.readdir(projectsDir)).filter((f) => f.endsWith(".mdx")).sort();
    } catch {
      files = [];
    }
    const projects: Project[] = [];
    for (const file of files) {
      const raw = await fs.readFile(path.join(projectsDir, file), "utf8");
      const { data, content } = matter(raw);
      const parsed = ProjectFrontmatterSchema.safeParse(data);
      if (!parsed.success) throw new ContentError(formatIssues(`content/projects/${file}`, parsed.error));
      if (content.trim() === "") throw new ContentError(`content/projects/${file}: body must not be empty`);
      projects.push({ ...parsed.data, slug: file.replace(/\.mdx$/, ""), body: content });
    }
    const problems = validateCollection(projects);
    if (problems.length > 0) throw new ContentError(`content/projects:\n  - ${problems.join("\n  - ")}`);
    return projects;
  }

  return {
    listProjects: () => (projectsCache ??= loadProjects()),

    async getProfile(): Promise<SiteProfile> {
      const [profile, skills, experience, education] = await Promise.all([
        readYaml("profile.yaml", ProfileSchema, true),
        readYaml("skills.yaml", SkillsSchema, false),
        readYaml("experience.yaml", ExperienceSchema, false),
        readYaml("education.yaml", EducationSchema, false),
      ]);
      return { profile, skills, experience, education };
    },

    async getRedirects(): Promise<Redirect[]> {
      const redirects = await readYaml("redirects.yaml", RedirectsSchema, false);
      const problems = validateRedirects(redirects);
      if (problems.length > 0) throw new ContentError(`content/data/redirects.yaml:\n  - ${problems.join("\n  - ")}`);
      return redirects;
    },
  };
}
