import Link from "next/link";
import type { Profile } from "@/domain/profile/profile.schema";

/** Same contact method in the same place on every page (WCAG 3.2.6 Consistent Help). */
export function SiteFooter({ profile, showResume }: { profile: Profile; showResume: boolean }) {
  return (
    <footer className="site-footer">
      <div className="page footer-grid">
        <div className="stack">
          <p style={{ fontWeight: 600 }}>{profile.name}</p>
          <p>
            <a className="link" href={`mailto:${profile.email}`}>
              {profile.email}
            </a>
          </p>
        </div>
        <ul className="footer-links" aria-label="Links">
          {profile.socials.map((s) => (
            <li key={s.url}>
              <a href={s.url} target="_blank" rel="noopener noreferrer">
                {s.label}
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </li>
          ))}
          {showResume && (
            <li>
              <a href="/resume.pdf" target="_blank" rel="noopener noreferrer">
                Résumé (PDF)
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </li>
          )}
          <li>
            <Link href="/privacy">Privacy</Link>
          </li>
        </ul>
      </div>
      <p className="page muted" style={{ marginTop: "var(--space-6)", fontSize: "var(--text-sm)" }}>
        © {new Date().getFullYear()} {profile.name}
      </p>
    </footer>
  );
}
