import Image from "next/image";
import Link from "next/link";
import type { Project } from "@/domain/project/project.schema";
import { formatPeriod } from "@/lib/format-date";
import { TagList } from "../ui/tag";

/**
 * One link per card (the title) stretched over the whole card, so assistive tech hears
 * a single link, not several. `headingLevel` keeps document structure correct.
 */
export function ProjectCard({ project, headingLevel = 2 }: { project: Project; headingLevel?: 2 | 3 }) {
  const Heading = `h${headingLevel}` as "h2" | "h3";
  return (
    <article className="card">
      {project.cover && (
        <Image
          className="card-cover"
          src={project.cover.src}
          alt={project.cover.alt}
          width={project.cover.width}
          height={project.cover.height}
          sizes="(min-width: 1024px) 22rem, (min-width: 768px) 45vw, 100vw"
        />
      )}
      <div className="card-body">
        <div>
          <p className="muted text-sm">{project.role}</p>
          <p className="muted text-sm">{formatPeriod(project.period.start, project.period.end)}</p>
        </div>
        <Heading>
          <Link className="card-link" href={`/projects/${project.slug}`}>
            {project.title}
          </Link>
        </Heading>
        <p>{project.summary}</p>
        <TagList items={project.stack} label="Built with" max={4} />
      </div>
    </article>
  );
}

export function ProjectGrid({ projects, headingLevel = 2 }: { projects: Project[]; headingLevel?: 2 | 3 }) {
  return (
    <ul className="grid gap-[var(--gutter)] md:grid-cols-2 lg:grid-cols-3" style={{ listStyle: "none", padding: 0 }}>
      {projects.map((p) => (
        <li key={p.slug} className="flex">
          <div className="flex w-full flex-col">
            <ProjectCard project={p} headingLevel={headingLevel} />
          </div>
        </li>
      ))}
    </ul>
  );
}
