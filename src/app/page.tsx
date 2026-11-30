import Link from "next/link";
import { ProjectGrid } from "@/components/sections/project-card";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { resumeAvailable } from "@/lib/resume";
import { siteUrl } from "@/lib/seo";
import { getContent } from "@/server/container";

export default async function HomePage() {
  const content = getContent();
  const [{ profile }, featured, published] = await Promise.all([
    content.getProfile(),
    content.getHomeProjects(),
    content.getPublishedProjects(),
  ]);
  // With a single project, skip the one-card index and go straight to the work.
  const workHref = published.length === 1 ? `/projects/${published[0]!.slug}` : "/projects";
  const personJsonLd = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: profile.name,
    jobTitle: profile.headline,
    url: siteUrl(),
    sameAs: profile.socials.map((s) => s.url),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(personJsonLd) }} />

      <section className="page section">
        <div className="reading stack">
          <h1 style={{ fontSize: "var(--text-display)", lineHeight: 1.1 }}>{profile.name}</h1>
          <p className="lead">{profile.headline}</p>
          <p>{profile.bio}</p>
          {profile.availability && <p className="muted">{profile.availability}</p>}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <ButtonLink href={workHref} variant="primary" size="lg">
              See my work
            </ButtonLink>
            {resumeAvailable() && (
              <ButtonLink href="/resume.pdf" variant="tertiary" target="_blank" rel="noopener noreferrer">
                Download résumé
                <span className="sr-only"> (PDF, opens in a new tab)</span>
              </ButtonLink>
            )}
            <ButtonLink href="/contact" variant="tertiary">
              Contact me
            </ButtonLink>
          </div>
        </div>
      </section>

      <section className="page section-tight" aria-labelledby="selected-work">
        <h2 id="selected-work">Selected work</h2>
        <div className="mt-6">
          {featured.length > 0 ? (
            <ProjectGrid projects={featured} headingLevel={3} />
          ) : (
            <EmptyState title="Projects are on the way">
              <p>New work will appear here soon. In the meantime you can get in touch.</p>
              <ButtonLink href="/contact" variant="secondary">
                Contact me
              </ButtonLink>
            </EmptyState>
          )}
        </div>
        {published.length > featured.length && (
          <p className="mt-6">
            <Link className="link" href="/projects">
              View all projects
            </Link>
          </p>
        )}
      </section>

      <section className="page section-tight">
        <p className="reading">
          Interested in working together?{" "}
          <Link className="link" href="/contact">
            Send me a message
          </Link>
          .
        </p>
      </section>
    </>
  );
}
