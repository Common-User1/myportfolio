import Link from "next/link";
import type { Project } from "@/domain/project/project.schema";

/** Omitted entirely when there is nothing to navigate to (for example, one project). */
export function ProjectNav({ previous, next }: { previous: Project | null; next: Project | null }) {
  if (!previous && !next) return null;
  return (
    <nav aria-label="More projects" className="flex flex-col gap-4 sm:flex-row sm:justify-between">
      {previous ? (
        <Link className="link" href={`/projects/${previous.slug}`}>
          Previous project: {previous.title}
        </Link>
      ) : (
        <span />
      )}
      {next && (
        <Link className="link" href={`/projects/${next.slug}`}>
          Next project: {next.title}
        </Link>
      )}
    </nav>
  );
}
