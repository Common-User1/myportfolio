import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MDXRemote } from "next-mdx-remote/rsc";
import { mdxComponents } from "@/components/mdx/mdx-components";
import { BrowserFrame } from "@/components/sections/browser-frame";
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
    <article className="page section" style={{ paddingTop: "var(--space-10)" }}>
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

      <header className="reading stack mt-8">
        <h1>{project.title}</h1>
        <p className="lead">{project.summary}</p>
      </header>

      <dl className="facts mt-8" data-reveal="">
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
        <div className="cta">
          {project.links.demo && (
            <ButtonLink href={project.links.demo} variant="primary" size="lg" target="_blank" rel="noopener noreferrer">
              Live demo
              <span className="sr-only"> (opens in a new tab)</span>
            </ButtonLink>
          )}
          {project.links.repo && (
            <ButtonLink href={project.links.repo} variant="secondary" size="lg" target="_blank" rel="noopener noreferrer">
              View source
              <span className="sr-only"> (opens in a new tab)</span>
            </ButtonLink>
          )}
        </div>
      )}

      {project.cover && (
        <div className="mt-12" style={{ maxWidth: "52rem" }} data-reveal="">
          <BrowserFrame project={project} priority sizes="(min-width: 1024px) 52rem, 100vw" />
        </div>
      )}

      <div className="reading prose mt-12">
        <MDXRemote source={project.body} components={mdxComponents} />
      </div>

      <div className="mt-16 stack-lg">
        <ProjectNav previous={previous} next={next} />
        <div className="cta-band" data-reveal="">
          <h2>Interested in working together?</h2>
          <div className="cta">
            <ButtonLink href="/contact" variant="secondary" size="lg">
              Send me a message
            </ButtonLink>
          </div>
        </div>
      </div>
    </article>
  );
}
