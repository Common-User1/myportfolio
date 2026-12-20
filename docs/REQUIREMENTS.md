# REQUIREMENTS.md: Requirements and Architecture

**Project:** Personal portfolio of Michael John Felices (internship and job applications)
**Version:** 1.3, reviewed 8 Dec 2026 (first written 28 Nov 2026 as "Requirements & Architecture")
**Status:** Launched at `https://michaeljohnfelices.vercel.app`. Decisions that changed during the build are in [`DECISIONS_AND_CORRECTIONS.md`](DECISIONS_AND_CORRECTIONS.md), which wins on any conflict. See [`README.md`](README.md) in this folder for the full document map.

---

## 1. Overview

**Purpose.** A fast, accessible personal portfolio that supports internship applications now and job applications later.

**Primary audience.** Recruiters and hiring managers who skim for one to two minutes, mostly on phones or in a quick desktop glance.

**Primary conversion goals** (in priority order):
1. Open a project and understand what was built and what the role was.
2. Download the résumé.
3. Make contact.

**Guiding decision.** The site is mostly static content with one dynamic feature (the contact form). The architecture is deliberately small: no admin login, no user accounts, and no database.

---

## 2. Constraint Compliance Matrix

Every principle from the brief is mapped to a concrete decision. "Where" points at the implementation.

| Principle | How it is enforced | Where |
|---|---|---|
| **Mobile-first** | CSS is written for about 360px first and enhanced with `min-width` breakpoints. No horizontal scroll at any width. | `src/app/globals.css`, `src/styles/tokens.css` |
| **Accessibility** | WCAG 2.2 AA target: semantic landmarks, 4.5:1 text contrast (verified in `design_guidelines.md` §1.2), visible focus, keyboard operation, 44×44px targets, `prefers-reduced-motion` respected. | `src/components/**`, `globals.css` |
| **Visual hierarchy** | One H1 per page, a fixed type scale, one accent color, one primary action per view. | `tokens.css`, page components |
| **SOLID** | Small single-purpose modules; the contact use case depends on the `Mailer` and `SpamVerifier` interfaces, not vendors. | `src/server/application/**` |
| **DRY** | One content schema, one token file, one layout shell, shared UI primitives. | `src/domain/**`, `src/components/ui/**` |
| **KISS** | No database, no CMS service, no separate backend, no state library. | whole repo |
| **Composition over inheritance** | Function components and hooks; a lint rule bans class inheritance (extending `Error` is allowed). | `eslint.config.mjs` |
| **ACID / relational data** | There is no relational data. Content lives in Git, where each commit is atomic, consistent, isolated by branch, and durable. A database would have to be PostgreSQL with transactions and constraints (`SYSTEM_DESIGN.md` §3 and §5). | `content/` |
| **Single source of truth** | Project data lives only in MDX frontmatter, validated by one schema. Theme state lives in one store. | `content/`, `theme-toggle.tsx` |
| **Least privilege** | No admin surface. The email key is send-only. Secrets are read only in server code. Dependabot has no merge rights. | `src/server/**` |
| **Secure by default** | Security headers, a CSP, server-side validation, and Turnstile bot protection are on from day one. The CSP currently allows inline scripts (see Known limitations). | `next.config.ts` |
| **Twelve-Factor** | See §9. | `docs/CI_CD_ROADMAP.md` §1 |

---

## 3. Functional Requirements

| ID | Requirement | Status |
|---|---|---|
| FR-1 | **Home page.** A short introduction, up to three featured projects (only existing projects are shown; no placeholder cards), and one primary action. | Done |
| FR-2 | **Project index and detail pages.** Title, summary, role, period, stack, problem, approach, outcome, links (repository, live demo). Images require alt text. | Done |
| FR-3 | **About page.** Narrative, skills by category, education, and experience (empty sections are hidden). | Done |
| FR-4 | **Résumé.** A single PDF at a stable URL with a visible last-updated date. The link appears only when the file exists. | Done |
| FR-5 | **Contact form.** Name, email, message. Validated on client and server, protected by Turnstile and a honeypot, delivered by email, with clear success and error states. The direct email and social links are always shown as a fallback. | Done (see Known limitations for the interim email sender) |
| FR-6 | **SEO and sharing.** Per-page title and description, Open Graph and Twitter cards with a generated share image, favicon, sitemap, robots, canonical URLs. | Done |
| FR-7 | **Theme.** Dark by default for everyone, with a light option; the choice persists in one place. | Done |
| FR-8 | **Analytics.** Privacy-friendly, cookieless analytics. | Not built. The privacy page states there is none. |
| FR-9 | **Portrait.** A portrait in a rounded purple frame with a soft glow and a gentle 3D tilt, in the hero and on About. It appears only when a photo is configured. | Done (waiting for the photo file) |
| FR-10 | **Typing roles.** The hero types out the roles (for example "Aspiring web developer", "BS Computer Science student") in turn. | Done |
| FR-11 | **Quick look on project cards.** A button opens extra facts (role, period, highlights, links) with an animation; cards also respond to hover. | Done |
| FR-12 | **Scroll reveal.** Sections fade in as they scroll into view. | Done |
| FR-13 | **Live clock.** The owner's current time (with the date) and how it compares with the visitor's time, on Home and Contact. | Done |
| FR-14 | **Developer terminal.** A simulated terminal with `help`, `about`, `projects`, `skills`, `contact`, and `clear`, answering from the real content. | Planned (second pull request) |
| FR-15 | **Floating 3D objects.** CSS-only floating shapes that react to the mouse. | Planned (second pull request) |
| FR-16 | **Loading animation.** A short branded intro, once per session, that can be skipped. | Planned (second pull request) |

---

### 3.1 Interaction rules (every animated or interactive feature must follow these)

1. **Reduced motion:** when the visitor asks for less motion, animation stops and the content is shown statically.
2. **No JavaScript:** the page stays complete and readable; nothing is hidden by JavaScript-only styles unless a fail-safe reveals it.
3. **Nothing exists only in an animation:** information in the terminal, the quick look, or the typing line is also available as ordinary page content or screen-reader text.
4. **Real controls:** interactive pieces are buttons and links that work with a keyboard and touch, never hover-only.
5. **Quiet for assistive technology:** ticking or animated text is hidden from screen readers and replaced by one stable plain-text equivalent.
6. **Cheap to run:** transforms and opacity only, no new runtime libraries for visual effects, and no layout shift.

## 4. Non-Functional Requirements

| Area | Target | Status |
|---|---|---|
| Performance | Lighthouse 95 or higher on mobile; LCP under 2.5 s, CLS under 0.1, INP under 200 ms; minimal client JavaScript | Not yet measured. Add a Lighthouse CI job. |
| Accessibility | WCAG 2.2 AA; zero critical axe violations | Built for it; automated axe run and a screen-reader pass are still to do |
| Availability | Static pages from the CDN; the site stays up if email or Turnstile is down | Met by design |
| Security | No known high-severity dependency vulnerabilities; headers graded A or better | CI runs `npm audit` for high severity; header grading not yet checked |
| Maintainability | Adding a project means adding one MDX file, with no code changes | Met |
| Cost | Free tier at launch (hosting, email, bot check) | Met (no custom domain yet) |

---

## 5. Architecture

**Style:** a statically generated site with one serverless endpoint.

**Content pages:** visitor, then CDN (pre-rendered HTML), then browser. No server runs per request.

**Contact form:** browser, then `POST /api/contact`, then validate payload, then verify the bot-check token, then send email, then return a structured result. The order is normative (`API.md` §3.1): validate before verifying, because the bot-check token is single use.

| Component | Responsibility | Notes |
|---|---|---|
| Next.js (App Router) and TypeScript | Rendering, routing, the single API route | Static generation for all content pages |
| MDX and YAML files | Project and profile content | The single source of truth for content |
| Zod schemas | Validate content at build time and form payloads at runtime | A build fails if content is invalid; the validator also compiles every MDX file |
| Contact route handler | Orchestrates origin check, parsing, and the use case | Depends on interfaces, not vendors |
| Resend | Email delivery | Attached resource |
| Cloudflare Turnstile | Bot verification | Attached resource |
| Vercel | Build, deploy, CDN, serverless | Free Hobby plan; any container host would also work |

**Why no separate backend or database.** There is no relational data, no multi-user writes, and no query workload. Adding them would increase cost, attack surface, and failure modes with no benefit to a recruiter.

---

## 6. Content Data Model (Single Source of Truth)

Each project is one MDX file in `content/projects/`. The schema is `src/domain/project/project.schema.ts`.

| Field | Type | Required | Rules |
|---|---|---|---|
| `slug` | string | derived | From the filename; unique; lowercase and hyphenated |
| `title` | string | yes | 3 to 80 characters |
| `summary` | string | yes | 20 to 160 characters; reused for SEO description and cards |
| `role` | string | yes | 2 to 80 characters |
| `period` | object | yes | `start` and optional `end` (ISO dates); a missing `end` means ongoing |
| `stack` | string[] | yes | 1 to 15 unique items |
| `status` | enum | yes | `draft`, `published`, or `archived` |
| `featured` | boolean | no | Default `false`; at most three may be `true` |
| `order` | number | conditional | 1 to 3; required exactly when `featured` is true |
| `links` | object | no | `repo` and `demo`, both HTTPS URLs |
| `cover` | object | no | `src`, **required** `alt` (5 to 140 characters), `width`, `height` |
| `publishedAt` | date | conditional | Required when `status` is `published` |

**Rules enforced by the loader and the content validator**
- Only `published` projects are rendered or listed in the sitemap; drafts are never exposed and look identical to unknown URLs.
- A cover without alt text fails validation.
- More than three featured projects, duplicate slugs, or duplicate featured orders fail validation.
- Only a published project may be featured.
- Renaming a published project requires a redirect in `content/data/redirects.yaml`.

**Other content:** `profile.yaml`, `skills.yaml`, `experience.yaml`, `education.yaml`, and `redirects.yaml` in `content/data/`, each with its own schema.

---

## 7. Contact Form Workflow and Edge Cases

**Happy path**
1. The visitor fills in the form; the client validates inline on blur and on submit.
2. Turnstile issues a token.
3. The browser submits to `/api/contact` with an idempotency key.
4. The server validates, verifies the token, and sends the email.
5. The UI shows a success message and moves focus to it.

**Edge cases** (all covered by tests or by the manual checks in `API.md`)

| Case | Behavior |
|---|---|
| Honeypot filled | Return a generic success response; send nothing |
| Token missing or invalid | 400 `BOT_CHECK_FAILED`; the widget resets |
| Validation fails | 422 with per-field errors; the UI shows a focused error summary and inline errors |
| Email provider outage | 502; friendly message plus the direct-email fallback; provider details never exposed |
| Bot-check service unreachable | 503; the form fails closed and shows the fallback |
| Burst of submissions | Rate limit at the platform firewall (not configured yet; see Known limitations) |
| Oversized or malformed body | 413 or 400 before any work is done |
| Header injection in name or email | Control characters and newlines are stripped or rejected |
| Cross-site request | 403 when the `Origin` header does not match |
| JavaScript disabled | The direct email link remains visible |
| Double submit | The button uses `aria-disabled` while pending and duplicates are ignored |
| Screen reader use | Errors and status are announced; focus moves on success and failure |

**Not stored:** submissions are emailed and not persisted.

---

## 8. Data and State

- **Content:** build-time, read-only, from MDX and YAML. Single source of truth.
- **Theme:** one external store (the saved value; only "light" is stored, dark is the default); an inline script applies it before first paint.
- **Form state:** local to the form component, managed by a reducer; no global store.
- **No client-side data fetching** other than the single contact request, so no state library is needed.
- **ACID position:** there is no relational data, so nothing to violate. Git provides atomic, durable, versioned changes to content.

**If a database is ever added** (for example a guestbook), use PostgreSQL with transactions around multi-statement writes, foreign keys and `CHECK` constraints, a least-privilege role, migrations in version control, and the connection string from the environment. The full design is in `SYSTEM_DESIGN.md`; it is deferred, not built.

---

## 9. Twelve-Factor Mapping

The factor-by-factor table is in `CI_CD_ROADMAP.md` §1. In short: one repository, dependencies from `package.json` and the committed `package-lock.json`, all configuration from validated environment variables, backing services behind interfaces, stateless processes, logs to stdout, and maintenance scripts that run from the same codebase.

**Environment variables** (documented in `.env.example` and `API.md` §1)

| Variable | Scope | Purpose |
|---|---|---|
| `APP_ENV` | server | `local`, `ci`, `staging`, or `production`; staging and production require real adapters |
| `SITE_URL` | build and server | Canonical URL for SEO, sitemap, and the share image |
| `MAILER_DRIVER`, `SPAM_VERIFIER` | server | Select real or fake adapters |
| `CONTACT_TO_EMAIL`, `CONTACT_FROM_EMAIL`, `RESEND_API_KEY` | server | Email delivery |
| `TURNSTILE_SECRET_KEY` | server | Server-side token verification |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | public | Widget key (safe to expose) |
| `LOG_LEVEL`, `RELEASE_SHA` | server | Logging and the `X-Release` header |

The app validates the environment at startup and exits with a clear message if it is wrong.

---

## 10. Security Design

**Least privilege**
- No admin interface, no authentication surface, no stored user data.
- The email key is send-only; secrets are read only in server-side code.
- Dependabot opens pull requests but cannot merge them.

**Secure by default**
- Response headers: `Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, and `frame-ancestors 'none'`.
- Server-side validation of every input; a request body size cap; origin check on the API.
- React escapes output by default; MDX is authored only by the owner.
- External links use `rel="noopener noreferrer"`.
- Third-party scripts are limited to Turnstile.
- CI runs a dependency audit; a secret scan is not yet configured.

**Threats considered:** form spam and abuse, header or email injection, XSS, clickjacking, dependency supply-chain compromise, and secret leakage through the client bundle or logs.

---

## 11. UI/UX and Design System

The design system is specified in [`design_guidelines.md`](design_guidelines.md) and implemented in `src/styles/tokens.css` and `src/app/globals.css`. Style direction: a dark-first, product-style design ("Midnight"): Geist and Geist Mono (self-hosted), one indigo accent, a soft glow and grid texture behind the page, and a light theme as an option. Screens and flows are in [`SCREEN_FLOWS.md`](SCREEN_FLOWS.md).

---

## 12. Code Structure and Quality

The actual structure is in `TECHNICAL_PLAN.md` §1.2. The principles apply as follows.

- **Single responsibility:** the loader loads, the schema validates, the mailer sends, the verifier checks bots.
- **Open/closed and dependency inversion:** swapping Resend for another provider means one new adapter and one line in `src/server/container.ts`.
- **Interface segregation:** `Mailer` exposes only `send`; `SpamVerifier` exposes only `verify`.
- **Composition:** sections are built from primitives; shared behavior goes in hooks; no inheritance.
- **DRY:** one schema defines both runtime validation and the TypeScript type; one token file drives all styling.
- **KISS:** each new dependency needs a written reason.
- TypeScript strict mode is on, ESLint enforces layer boundaries, and there is no `any` without a reason.

---

## 13. Testing and CI/CD

| Layer | Tool | Status |
|---|---|---|
| Static | TypeScript, ESLint (including layer rules) | In CI |
| Content | `npm run validate:content` (schema, cross-entity rules, MDX compilation, files exist) | In CI |
| Unit and integration | Vitest (50 tests) | In CI |
| Build | `next build` | In CI |
| Dependency audit | `npm audit --omit=dev --audit-level=high` | In CI |
| Accessibility (axe), end to end (Playwright), Lighthouse | Planned | Not built |

**Pipeline today:** pull request or push to `main`, then install from the lockfile, validate content, lint, type check, test, build, and audit. Vercel builds and deploys every push to `main` and creates a preview for every pull request. The fuller pipeline and the VPS alternative are in `CI_CD_ROADMAP.md`.

---

## 14. Roadmap

| Phase | Scope | Status |
|---|---|---|
| 0. Foundations | Repo, CI, tokens, layout shell, security headers, env validation | Done |
| 1. Content | Schema, loader, project pages, home, about, résumé | Done (one project) |
| 2. Contact | Form, Turnstile, email, edge cases, tests | Done |
| 3. Polish | SEO, favicon and share image, accessibility audit, performance tuning | Partly done; audit and tuning remain |
| 4. Optional | More projects; analytics; blog; a database-backed feature | Not started |

---

## 15. Assumptions and Open Questions

**Decided**
1. The owner is the sole editor and Git is the content tool.
2. Contact submissions are emailed and not stored.
3. English only.
4. Dark-first "Midnight" direction (indigo accent, Geist); no photo.
5. One project at launch (Grade Checker); two more may be added later.
6. No custom domain yet; the free `vercel.app` address is used.

**Still open**
1. A custom domain (`michaeljohnfelices.com` appeared available but is not purchased).
2. Projects 2 and 3.
3. Whether to add analytics, and which product.
4. Brand preferences, if any.

**Known limitations** are listed in `DECISIONS_AND_CORRECTIONS.md` §5.
