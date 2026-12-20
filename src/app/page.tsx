import Link from "next/link";
import { ArrowIcon } from "@/components/layout/icons";
import { BrowserFrame } from "@/components/sections/browser-frame";
import { GlanceCard } from "@/components/sections/glance-card";
import { ProfilePhoto } from "@/components/sections/profile-photo";
import { TypingRoles } from "@/components/sections/typing-roles";
import { ProjectShowcase } from "@/components/sections/project-card";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { TagList } from "@/components/ui/tag";
import { buildGlanceFacts } from "@/lib/glance";
import { resumeAvailable } from "@/lib/resume";
import { siteUrl } from "@/lib/seo";
import { splitTagline } from "@/lib/tagline";
import { getContent } from "@/server/container";

export default async function HomePage() {
  const content = getContent();
  const [site, featured, published] = await Promise.all([
    content.getProfile(),
    content.getHomeProjects(),
    content.getPublishedProjects(),
  ]);
  const { profile, skills, education } = site;
  const lead = featured[0];
  // With a single project, skip the one-card index and go straight to the work.
  const workHref = published.length === 1 ? `/projects/${published[0]!.slug}` : "/projects";
  const tagline = splitTagline(profile.tagline ?? profile.headline, profile.taglineHighlight);
  const facts = buildGlanceFacts({ profile, skills, education });
  const tools = [...new Set(skills.flatMap((g) => g.items))];
  const photo = profile.photo;
  // The portrait takes the hero visual; without one, the lead project's preview does; without that, the facts card.
  const showFrame = !photo && Boolean(lead?.cover);
  const glanceBelow = Boolean(photo) || showFrame;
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

      <section className="page hero">
        <div>
          {profile.availability && (
            <p className="pill">
              <span className="dot" aria-hidden="true" />
              {profile.availability}
            </p>
          )}
          <h1 className="hero-title">
            {tagline.before}
            {tagline.highlight && <span className="hl">{tagline.highlight}</span>}
            {tagline.after}
          </h1>
          {profile.roles && <TypingRoles roles={profile.roles} />}
          <p className="lead reading">{profile.intro ?? profile.bio}</p>
          <div className="cta">
            <ButtonLink href={workHref} variant="primary" size="lg">
              See my work <ArrowIcon />
            </ButtonLink>
            {resumeAvailable() && (
              <ButtonLink href="/resume.pdf" variant="secondary" size="lg" target="_blank" rel="noopener noreferrer">
                Download résumé
                <span className="sr-only"> (PDF, opens in a new tab)</span>
              </ButtonLink>
            )}
          </div>
          <ul className="meta" aria-label="Find me online">
            {profile.socials.map((s) => (
              <li key={s.url}>
                <a href={s.url} target="_blank" rel="noopener noreferrer">
                  {s.label}
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              </li>
            ))}
            <li>
              <a href={`mailto:${profile.email}`}>{profile.email}</a>
            </li>
          </ul>
        </div>

        {photo ? (
          <div className="hero-photo">
            <ProfilePhoto photo={photo} priority />
          </div>
        ) : showFrame && lead ? (
          <Link className="frame-link hero-visual" href={`/projects/${lead.slug}`}>
            <BrowserFrame project={lead} priority sizes="(min-width: 1024px) 34rem, 100vw" />
            <span className="sr-only">Open the {lead.title} case study</span>
          </Link>
        ) : (
          <GlanceCard facts={facts} />
        )}
      </section>

      {glanceBelow && (
        <section className="page" aria-labelledby="glance-title" data-reveal="">
          <h2 id="glance-title" className="sr-only">
            At a glance
          </h2>
          <GlanceCard facts={facts} labelledBy="glance-title" />
        </section>
      )}

      <section className="page section" aria-labelledby="selected-work" data-reveal="">
        <div className="section-head">
          <div>
            <h2 id="selected-work">Selected work</h2>
            <p className="muted">What I have built, the problem each one solves, and how.</p>
          </div>
          {published.length > featured.length && (
            <ButtonLink href="/projects" variant="secondary" size="sm">
              All projects
            </ButtonLink>
          )}
        </div>
        {featured.length > 0 ? (
          <ProjectShowcase projects={featured} headingLevel={3} />
        ) : (
          <EmptyState title="Projects are on the way">
            <p>New work will appear here soon. In the meantime you can get in touch.</p>
            <ButtonLink href="/contact" variant="secondary">
              Contact me
            </ButtonLink>
          </EmptyState>
        )}
      </section>

      {tools.length > 0 && (
        <section className="page" aria-labelledby="tools-title" style={{ paddingBottom: "var(--space-section)" }} data-reveal="">
          <h2 id="tools-title" style={{ marginBottom: "var(--space-5)" }}>
            What I work with
          </h2>
          <TagList items={tools} label="Tools and languages" />
        </section>
      )}

      <section className="page" style={{ paddingBottom: "var(--space-section)" }} data-reveal="">
        <div className="cta-band">
          <h2>Interested in working together?</h2>
          <p className="lead" style={{ marginTop: "var(--space-3)" }}>
            I am happy to talk about internships and projects.
          </p>
          <div className="cta">
            <ButtonLink href="/contact" variant="secondary" size="lg">
              Send me a message
            </ButtonLink>
          </div>
        </div>
      </section>
    </>
  );
}
