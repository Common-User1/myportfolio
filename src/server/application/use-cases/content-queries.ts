import { selectHomeProjects, selectPublished } from "@/domain/project/project.rules";
import type { Project } from "@/domain/project/project.schema";
import type { ContentRepository } from "../ports/content-repository";

export type ProjectView = {
  project: Project;
  /** Archived projects stay reachable (links never break) but show a notice. */
  archived: boolean;
  previous: Project | null;
  next: Project | null;
};

/** Read-side use cases. Drafts and unknown slugs are indistinguishable (both return null). */
export function createContentQueries(repo: ContentRepository) {
  return {
    async getPublishedProjects(): Promise<Project[]> {
      return selectPublished(await repo.listProjects());
    },

    async getHomeProjects(): Promise<Project[]> {
      return selectHomeProjects(await repo.listProjects());
    },

    async getProject(slug: string): Promise<ProjectView | null> {
      const all = await repo.listProjects();
      const project = all.find((p) => p.slug === slug);
      if (!project || project.status === "draft") return null;
      const published = selectPublished(all);
      const index = published.findIndex((p) => p.slug === slug);
      return {
        project,
        archived: project.status === "archived",
        previous: index > 0 ? (published[index - 1] ?? null) : null,
        next: index >= 0 ? (published[index + 1] ?? null) : null,
      };
    },

    /** Slugs that get a static page: published and archived (never drafts). */
    async getRoutableSlugs(): Promise<string[]> {
      return (await repo.listProjects()).filter((p) => p.status !== "draft").map((p) => p.slug);
    },

    getProfile: () => repo.getProfile(),
    getRedirects: () => repo.getRedirects(),
  };
}
export type ContentQueries = ReturnType<typeof createContentQueries>;
