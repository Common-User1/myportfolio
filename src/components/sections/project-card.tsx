import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";
import type { Project } from "@/domain/project/project.schema";
import { formatPeriod } from "@/lib/format-date";
import { ArrowIcon } from "../layout/icons";
import { QuickLook } from "./quick-look";
import { TagList } from "../ui/tag";

type Variant = "standard" | "lead" | "wide";

/**
 * One link per card (the title) stretched over the whole card, so assistive tech hears
 * a single link, not several. `headingLevel` keeps document structure correct. The preview
 * appears only when the project has a cover: there are no placeholder images.
 */
export function ProjectCard({
  project,
  headingLevel = 2,
  variant = "standard",
}: {
  project: Project;
  headingLevel?: 2 | 3;
  variant?: Variant;
}) {
  const Heading = `h${headingLevel}` as "h2" | "h3";
  return (
    <article className={`card card-${variant}`}>
      <div className="card-body">
        <TagList items={project.stack} label="Built with" max={4} />
        <Heading className="card-title">
          <Link className="card-link" href={`/projects/${project.slug}`}>
            {project.title}
          </Link>
        </Heading>
        <p className="muted">{project.summary}</p>
        <QuickLook
          title={project.title}
          role={project.role}
          period={formatPeriod(project.period.start, project.period.end)}
          highlights={project.highlights}
          links={project.links}
        >
          <span className="card-more" aria-hidden="true">
            Read the case study <ArrowIcon />
          </span>
        </QuickLook>
      </div>
      {project.cover && (
        <div className="pv">
          <Image
            src={project.cover.src}
            alt={project.cover.alt}
            width={project.cover.width}
            height={project.cover.height}
            sizes={variant === "standard" ? "(min-width: 1024px) 24rem, (min-width: 768px) 45vw, 100vw" : "(min-width: 1024px) 40rem, 100vw"}
          />
        </div>
      )}
    </article>
  );
}

/**
 * Home showcase. The layout adapts to how many projects exist (one wide card, two columns,
 * or one large card beside two smaller ones) so it never looks half empty.
 */
export function ProjectShowcase({ projects, headingLevel = 3 }: { projects: Project[]; headingLevel?: 2 | 3 }) {
  const items = projects.slice(0, 3);
  const layout = items.length === 1 ? "showcase-1" : items.length === 2 ? "showcase-2" : "showcase-3";
  return (
    <ul className={`showcase ${layout}`}>
      {items.map((p, i) => (
        <li key={p.slug} data-reveal="" style={{ "--reveal-delay": `${i * 90}ms` } as CSSProperties}>
          <ProjectCard
            project={p}
            headingLevel={headingLevel}
            variant={items.length === 1 ? "wide" : items.length >= 3 && i === 0 ? "lead" : "standard"}
          />
        </li>
      ))}
    </ul>
  );
}

/** Projects index: the same adaptive layout up to three, then an even grid for more. */
export function ProjectGrid({ projects, headingLevel = 2 }: { projects: Project[]; headingLevel?: 2 | 3 }) {
  if (projects.length <= 3) return <ProjectShowcase projects={projects} headingLevel={headingLevel} />;
  return (
    <ul className="showcase" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 22rem), 1fr))" }}>
      {projects.map((p) => (
        <li key={p.slug}>
          <ProjectCard project={p} headingLevel={headingLevel} />
        </li>
      ))}
    </ul>
  );
}
