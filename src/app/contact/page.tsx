import type { Metadata } from "next";
import { ContactForm } from "@/components/forms/contact-form";
import { LiveClock } from "@/components/sections/live-clock";
import { getContent } from "@/server/container";

export const metadata: Metadata = {
  title: "Contact",
  description: "Get in touch about internships, projects, or collaboration.",
};

export default async function ContactPage() {
  const { profile } = await getContent().getProfile();
  return (
    <div className="page section" style={{ paddingTop: "var(--space-10)" }}>
      <header className="reading stack">
        <h1>Contact</h1>
        {profile.availability && <p className="lead">{profile.availability}</p>}
        <p>
          Prefer email? Write to{" "}
          <a className="link" href={`mailto:${profile.email}`}>
            {profile.email}
          </a>
          .
        </p>
      </header>
      <div className="mt-10 grid gap-6 lg:grid-cols-[7fr_5fr] lg:items-start">
        <div className="panel-card">
          <ContactForm fallbackEmail={profile.email} siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY} />
        </div>
        {(profile.socials.length > 0 || profile.timezone) && (
          <aside className="stack-lg" aria-label="Other ways to reach me">
            {profile.timezone && (
              <div className="panel-card stack">
                <h2 style={{ fontSize: "var(--text-h3)" }}>My local time</h2>
                <LiveClock timeZone={profile.timezone} place={profile.location ?? profile.timezone} />
              </div>
            )}
            {profile.socials.length > 0 && (
              <div className="panel-card stack">
                <h2 style={{ fontSize: "var(--text-h3)" }}>Elsewhere</h2>
                <ul className="stack">
                  {profile.socials.map((s) => (
                    <li key={s.url}>
                      <a className="link" href={s.url} target="_blank" rel="noopener noreferrer">
                        {s.label}
                        <span className="sr-only"> (opens in a new tab)</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </aside>
        )}
      </div>
    </div>
  );
}
