import type { Redirect, SiteProfile } from "@/domain/profile/profile.schema";
import type { Project } from "@/domain/project/project.schema";

export interface ContentRepository {
  /** Every valid project in every status. Visibility rules are applied by use cases. */
  listProjects(): Promise<Project[]>;
  getProfile(): Promise<SiteProfile>;
  getRedirects(): Promise<Redirect[]>;
}
