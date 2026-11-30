# DECISIONS_AND_CORRECTIONS.md

**Date:** 29 Nov 2026 · **Applies to:** the six specification documents and the starter repository.
This file records what was decided, what changed because of it, where the repository deliberately differs from
the specs, and which statements in the earlier documents are now wrong. **Where this file disagrees with an
earlier document, this file wins.**

## 1. Decisions recorded

| ID | Decision |
|---|---|
| Q1 | No database. File-based content (Profile A). Phase 7 (guestbook, view counters) is shelved. |
| Q2 | Contact messages are emailed only; nothing is stored. |
| Q3 | No NDA or private projects. |
| O1 | Deploy on Vercel first. The VPS path (`CI_CD_ROADMAP.md` §5) is deferred but kept. |
| Q5 | **Changed:** one project at launch (Grade Checker), not three. Slots 2 and 3 are reserved, with **no placeholder cards**. |
| Q12 | Domain candidates, in order: `michaeljohnfelices.com`, `.dev`, `.me`. **Availability not verified.** Use it once bought. |
| Branding | Use the full name, Michael John Felices, in metadata and branding. |
| Home | Grade Checker appears first (`featured: true`, `order: 1`). |

## 2. What changed because there is one project

| Area | Behavior now |
|---|---|
| Home | Shows one card under "Selected work"; no "View all projects" link (there is nothing more to view); no empty slots. |
| Home primary action | "See my work" links **directly** to the project when exactly one project is published, instead of a one-card index. This adapts `SCREEN_FLOWS.md` S1. With two or more projects it links to `/projects`. |
| Project page | No previous/next navigation (already specified for a single project). |
| Adding projects 2 and 3 | Add one MDX file each. Set `featured: true` and `order: 2` or `3` to feature them. No code changes. |

## 3. Starter repository: what exists and what was verified

Built: Phases 0 to 3 of `TECHNICAL_PLAN.md` in thin form: tokens and layout shell, domain schemas and rules,
file-based content pipeline, all pages (Home, Projects, Project detail, About, Contact, Privacy, 404, error),
the contact API with Resend and Turnstile adapters plus local fakes, `GET /api/health`, startup environment
validation, security headers, sitemap and robots, and CI.

Verified in the build environment (not in a real browser):

- 40 unit tests pass; type check, lint, and content validation pass; production build is clean with no warnings.
- Every page returns the right status; unknown and draft slugs return 404.
- The contact API returns the documented status for each case: 405, 415, 400 (malformed, array, unknown key), 422, 403,
  413, 200 (success and honeypot); every response is `no-store` with a request ID; logs contain no personal data.
- A `production` start without real adapters exits with a readable error; a complete configuration boots.
- No secrets appear in the client bundle.

**Not verified, so please check:** how the pages look and behave in a real browser (layout, dark mode, keyboard
use, mobile menu, screen reader), the live Resend and Turnstile calls (they need your keys), and Vercel deployment.

Not built yet: end-to-end tests, Lighthouse and header checks in CI, analytics, per-project share images and
manifest, Dockerfile and VPS scripts, and the optional database features.

## 4. Deliberate differences between the repository and the specs

| Spec said | Repository does | Why |
|---|---|---|
| CSP with no unsafe inline scripts | `script-src` and `style-src` include `'unsafe-inline'` (plus the Turnstile origin) | The framework injects small inline scripts; nonces would force every page to render dynamically. **Known issue; tighten to hashes/nonces later.** |
| Tailwind consumes the tokens | Tailwind is imported and used for layout utilities; component styling uses token-based classes in `globals.css` | Simpler and fully token-pure; avoids theme-variable aliasing problems |
| pnpm | npm (`package-lock.json`) | Fewer moving parts for a first setup; swap later if wanted |
| dependency-cruiser | ESLint `no-restricted-imports` per layer | Same enforcement, one less tool |
| Separate use-case files | `content-queries.ts` groups the read-side queries | Same responsibility, fewer files |
| `scripts/validate-content.ts` | `scripts/validate-content.mts` (ES module); it also **compiles every project's MDX** | MDX syntax mistakes (for example an HTML comment) fail validation with the file name instead of breaking the production build |
| Build fails if résumé missing | Résumé links are **hidden** until `public/resume.pdf` exists; validator warns | Matches "never show a link without a file" and lets you launch before the PDF is ready |
| `FEATURE_DB` and database variables | Omitted | Phase 7 shelved |
| Inter with full subsets | Inter, Latin subset only, self-hosted | Smaller; non-Latin characters fall back to the system font |

## 5. Corrections to the earlier documents

| Document and section | Correction |
|---|---|
| `API.md` §0.2 R1 to R7 | Already corrections to `TECHNICAL_PLAN.md` §5.2 (validate before verifying the single-use bot token; 415 and 403 codes; new bot-check error codes; health route; extra env vars; idempotency header). Implemented as written. |
| `CI_CD_ROADMAP.md` §0.2 C1 to C5 | `APP_ENV` replaces `NODE_ENV` for the "real adapters required" rule; `RELEASE_SHA`/`X-Release`; per-environment builds; proxy rate limits; container hardening. `APP_ENV`, `RELEASE_SHA`, and `X-Release` are implemented. |
| `TECHNICAL_PLAN.md` §6, §7 | Launch scope is **one** project, not three. Phase 7 is shelved. |
| `SYSTEM_DESIGN.md` §6 | Q1, Q2, Q3, Q5, Q12 are answered (see §1). |
| `SCREEN_FLOWS.md` S1 | Home action adapts for a single project (see §2). |
| `API.md` §1.2 | **Vercel needs `APP_ENV` set explicitly** (`production` for Production, `staging` for Preview). The preview `SITE_URL` must be `https`; the production URL is acceptable. |
| `API.md` §3.1 | Processing order is as implemented; the idempotency key is forwarded to Resend. Confirm in Resend's documentation that it honors the header before relying on it. |
| `SCREEN_FLOWS.md` S6 / Privacy | The privacy page states: no analytics, no cookies, theme choice stored locally. Update it if you add analytics or a host that logs differently. |
| `CI_CD_ROADMAP.md` §4 | The shipped `ci.yml` covers verify and security only; E2E, Lighthouse, and header checks remain on the roadmap. Actions are referenced by tag, not SHA; pin them (Dependabot is configured to update them). |

## 6. Content notes (please verify)

- **Cover image:** cropped from your repository's `screenshot.png` to remove the browser window and the saved-student
  rows (which show sample names). Recapture a clean one if you prefer.
- **Project dates:** `period.start` is the repository's creation date (30 Oct 2026); the project is shown as ongoing
  because it is still being updated. `publishedAt` is today's date. Edit both if wrong.
- **Project write-up:** drawn only from your README and the live demo, with a plain-language Problem section for you to
  rewrite. Role is a neutral "Developer".
- **Headline and bio:** drafts based on what you told me (a student looking for an internship, building web tools with
  HTML, CSS, and JavaScript). Replace them. The public email is a placeholder and the build warns until you do.
- **Domain:** not verified. Check availability at a registrar; enable privacy protection and auto-renew when you buy.
  Email can keep landing in your current inbox; add Resend's DNS records so mail sent from the domain is trusted.
