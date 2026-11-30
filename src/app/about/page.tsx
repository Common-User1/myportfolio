import type { Metadata } from "next";
import Link from "next/link";
import { ButtonLink } from "@/components/ui/button";
import { TagList } from "@/components/ui/tag";
import { formatMonthYear, formatPeriod } from "@/lib/format-date";
import { resumeAvailable } from "@/lib/resume";
import { getContent } from "@/server/container";

export const metadata: Metadata = { title: "About", description: "Background, skills, and experience." };

export default async function AboutPage() {
  const { profile, skills, experience, education } = await getContent().getProfile();
  return (
    <div className="page section">
      <div className="reading stack">
        <h1>About</h1>
        <p className="lead">{profile.headline}</p>
        <p>{profile.bio}</p>
        {profile.location && <p className="muted">{profile.location}</p>}
      </div>

      {skills.length > 0 && (
        <section className="mt-12" aria-labelledby="skills">
          <h2 id="skills">Skills</h2>
          <div className="mt-4 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {skills.map((group) => (
              <div key={group.category} className="stack">
                <h3>{group.category}</h3>
                <TagList items={group.items} label={group.category} />
              </div>
            ))}
          </div>
        </section>
      )}

      {experience.length > 0 && (
        <section className="mt-12" aria-labelledby="experience">
          <h2 id="experience">Experience</h2>
          <ol className="timeline mt-4">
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
        <section className="mt-12" aria-labelledby="education">
          <h2 id="education">Education</h2>
          <ol className="timeline mt-4">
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

      <section className="mt-12 reading stack">
        {resumeAvailable() && (
          <p>
            <ButtonLink href="/resume.pdf" variant="secondary" target="_blank" rel="noopener noreferrer">
              Résumé (PDF)
              <span className="sr-only"> (opens in a new tab)</span>
            </ButtonLink>
            {profile.resumeUpdatedAt && (
              <span className="muted ml-3 text-sm">Updated {formatMonthYear(profile.resumeUpdatedAt)}</span>
            )}
          </p>
        )}
        <p>
          Want to talk?{" "}
          <Link className="link" href="/contact">
            Send me a message
          </Link>
          .
        </p>
      </section>
    </div>
  );
}
