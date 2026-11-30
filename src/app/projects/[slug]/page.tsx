import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MDXRemote } from "next-mdx-remote/rsc";
import { mdxComponents } from "@/components/mdx/mdx-components";
import { Breadcrumbs } from "@/components/sections/breadcrumbs";
import { ProjectNav } from "@/components/sections/project-nav";
import { ButtonLink } from "@/components/ui/button";
import { TagList } from "@/components/ui/tag";
import { formatPeriod } from "@/lib/format-date";
import { getContent } from "@/server/container";

type Props = { params: Promise<{ slug: string }> };

// Only published and archived slugs exist; drafts and unknown slugs return 404.
export const dynamicParams = false;

export async function generateStaticParams() {
  return (await getContent().getRoutableSlugs()).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const view = await getContent().getProject(slug);
  if (!view) return {};
  const { project } = view;
  return {
    title: project.title,
    description: project.summary,
    alternates: { canonical: `/projects/${project.slug}` },
    openGraph: {
      title: project.title,
      description: project.summary,
      type: "article",
      ...(project.cover ? { images: [{ url: project.cover.src, alt: project.cover.alt }] } : {}),
    },
    ...(view.archived ? { robots: { index: false, follow: true } } : {}),
  };
}

export default async function ProjectPage({ params }: Props) {
  const { slug } = await params;
  const view = await getContent().getProject(slug);
  if (!view) notFound();
  const { project, archived, previous, next } = view;

  return (
    <article className="page section">
      <Breadcrumbs items={[{ label: "Projects", href: "/projects" }, { label: project.title }]} />

      {archived && (
        <div className="notice mt-6" role="note">
          <p>
            <strong>This project is no longer listed.</strong> It is kept here so existing links keep working.{" "}
            <Link className="link" href="/projects">
              See current projects
            </Link>
            .
          </p>
        </div>
      )}

      <header className="reading stack mt-6">
        <h1>{project.title}</h1>
        <p className="lead">{project.summary}</p>
        <dl className="facts">
          <div>
            <dt>Role</dt>
            <dd>{project.role}</dd>
          </div>
          <div>
            <dt>Period</dt>
            <dd>{formatPeriod(project.period.start, project.period.end)}</dd>
          </div>
          <div>
            <dt>Built with</dt>
            <dd>
              <TagList items={project.stack} label="Built with" />
            </dd>
          </div>
        </dl>
        {project.links && (
          <div className="flex flex-wrap gap-3 pt-2">
            {project.links.demo && (
              <ButtonLink href={project.links.demo} variant="primary" target="_blank" rel="noopener noreferrer">
                Live demo
                <span className="sr-only"> (opens in a new tab)</span>
              </ButtonLink>
            )}
            {project.links.repo && (
              <ButtonLink href={project.links.repo} variant="secondary" target="_blank" rel="noopener noreferrer">
                View source
                <span className="sr-only"> (opens in a new tab)</span>
              </ButtonLink>
            )}
          </div>
        )}
      </header>

      {project.cover && (
        <figure className="mt-10" style={{ maxWidth: "48rem" }}>
          <Image
            src={project.cover.src}
            alt={project.cover.alt}
            width={project.cover.width}
            height={project.cover.height}
            priority
            sizes="(min-width: 768px) 48rem, 100vw"
            style={{ width: "100%", height: "auto", border: "1px solid var(--color-border)", borderRadius: "var(--radius-md)" }}
          />
        </figure>
      )}

      <div className="reading prose mt-10">
        <MDXRemote source={project.body} components={mdxComponents} />
      </div>

      <div className="mt-12 stack-lg">
        <ProjectNav previous={previous} next={next} />
        <p>
          Interested in working together?{" "}
          <Link className="link" href="/contact">
            Send me a message
          </Link>
          .
        </p>
      </div>
    </article>
  );
}
