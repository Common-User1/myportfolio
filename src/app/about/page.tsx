import type { Metadata } from "next";
import { GlanceCard } from "@/components/sections/glance-card";
import { ProfilePhoto } from "@/components/sections/profile-photo";
import { ButtonLink } from "@/components/ui/button";
import { TagList } from "@/components/ui/tag";
import { buildGlanceFacts } from "@/lib/glance";
import { formatMonthYear, formatPeriod } from "@/lib/format-date";
import { resumeAvailable } from "@/lib/resume";
import { getContent } from "@/server/container";

export const metadata: Metadata = { title: "About", description: "Background, skills, and experience." };

export default async function AboutPage() {
  const { profile, skills, experience, education } = await getContent().getProfile();
  const facts = buildGlanceFacts({ profile, skills, education });
  return (
    <div className="page section" style={{ paddingTop: "var(--space-10)" }}>
      <header className={profile.photo ? "about-head" : undefined}>
        <div className="reading stack">
          <h1>About</h1>
          <p className="lead">{profile.headline}</p>
        </div>
        {profile.photo && <ProfilePhoto photo={profile.photo} size="sm" priority />}
      </header>

      <div className="mt-10" data-reveal="">
        <GlanceCard facts={facts} />
      </div>

      <section className="mt-12 reading stack" aria-labelledby="background" data-reveal="">
        <h2 id="background">Background</h2>
        <p>{profile.bio}</p>
        {profile.location && <p className="muted">{profile.location}</p>}
      </section>

      {skills.length > 0 && (
        <section className="mt-12" aria-labelledby="skills" data-reveal="">
          <h2 id="skills">Skills</h2>
          <div className="mt-5 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {skills.map((group) => (
              <div key={group.category} className="panel-card stack">
                <h3>{group.category}</h3>
                <TagList items={group.items} label={group.category} />
              </div>
            ))}
          </div>
        </section>
      )}

      {experience.length > 0 && (
        <section className="mt-12" aria-labelledby="experience" data-reveal="">
          <h2 id="experience">Experience</h2>
          <ol className="timeline mt-5">
            {[...experience]
              .sort((a, b) => b.start.localeCompare(a.start))
              .map((e) => (
                <li key={`${e.organization}-${e.start}`} className="stack">
                  <h3>{e.title}</h3>
                  <p>{e.organization}</p>
                  <p className="muted text-sm">{formatPeriod(e.start, e.end)}</p>
                  <ul className="list-disc pl-6">
                    {e.highlights.map((h) => (
                      <li key={h}>{h}</li>
                    ))}
                  </ul>
                </li>
              ))}
          </ol>
        </section>
      )}

      {education.length > 0 && (
        <section className="mt-12" aria-labelledby="education" data-reveal="">
          <h2 id="education">Education</h2>
          <ol className="timeline mt-5">
            {[...education]
              .sort((a, b) => b.start.localeCompare(a.start))
              .map((e) => (
                <li key={`${e.institution}-${e.start}`} className="stack">
                  <h3>{e.program}</h3>
                  <p>{e.institution}</p>
                  <p className="muted text-sm">{formatPeriod(e.start, e.end)}</p>
                  {e.notes && <p>{e.notes}</p>}
                </li>
              ))}
          </ol>
        </section>
      )}

      <section className="mt-12" data-reveal="">
        <div className="cta-band">
          <h2>Want to talk?</h2>
          <div className="cta">
            <ButtonLink href="/contact" variant="secondary" size="lg">
              Send me a message
            </ButtonLink>
            {resumeAvailable() && (
              <ButtonLink href="/resume.pdf" variant="tertiary" target="_blank" rel="noopener noreferrer">
                Résumé (PDF)
                <span className="sr-only"> (opens in a new tab)</span>
              </ButtonLink>
            )}
          </div>
          {profile.resumeUpdatedAt && resumeAvailable() && (
            <p className="muted text-sm" style={{ marginTop: "var(--space-3)" }}>
              Résumé updated {formatMonthYear(profile.resumeUpdatedAt)}
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
