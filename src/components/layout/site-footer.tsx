import Link from "next/link";
import type { Profile } from "@/domain/profile/profile.schema";

/** Same contact method in the same place on every page (WCAG 3.2.6 Consistent Help). */
export function SiteFooter({ profile, showResume }: { profile: Profile; showResume: boolean }) {
  return (
    <footer className="section-tight" style={{ borderTop: "1px solid var(--color-border)" }}>
      <div className="page flex flex-col gap-4 md:flex-row md:justify-between">
        <div className="stack">
          <p>
            <a className="link" href={`mailto:${profile.email}`}>
              {profile.email}
            </a>
          </p>
          <ul className="flex flex-wrap gap-x-6 gap-y-1" aria-label="Profiles">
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
        <ul className="flex flex-wrap gap-x-6 gap-y-1 md:justify-end" aria-label="More">
          {showResume && (
            <li>
              <a className="link" href="/resume.pdf" target="_blank" rel="noopener noreferrer">
                Résumé (PDF)
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </li>
          )}
          <li>
            <Link className="link" href="/privacy">
              Privacy
            </Link>
          </li>
        </ul>
      </div>
      <p className="page muted mt-4 text-sm">© {new Date().getFullYear()} {profile.name}</p>
    </footer>
  );
}
