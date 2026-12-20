# TECHNICAL_PLAN.md

**Project:** Personal Portfolio (internship and job applications)
**Status:** v1.3, reviewed 8 Dec 2026. Phases 0 to 3 are built in thin form and the site is live; §6 shows the status of every phase. Deliberate differences from this plan are in [`DECISIONS_AND_CORRECTIONS.md`](DECISIONS_AND_CORRECTIONS.md), which wins on any conflict.
**Depends on:** [`REQUIREMENTS.md`](REQUIREMENTS.md)
**Methodology:** Spec-driven development. This document is the contract; code that diverges from it requires a spec change first.

---

## 0. Reading Guide and Key Decisions

| Decision | Choice | Rationale |
|---|---|---|
| Application shape | One Next.js (App Router) + TypeScript app | Static pages plus one serverless endpoint. A separate backend adds cost and attack surface for no benefit (KISS). |
| "Backend" | Server-only modules inside the same repo (`src/server`) plus one route handler | Keeps a hard backend/frontend boundary without a second deployable. |
| Persistence at launch | **None.** Content is MDX and typed data files in Git | No relational data exists at launch. |
| Persistence in Phase 7 (optional) | PostgreSQL | Only if you choose to add a guestbook or view counters. Specified in §4.3 so the design is ready, not built. |
| Package manager and runtime | npm with a committed `package-lock.json`, Node 22 pinned via `.nvmrc` and `engines` | Twelve-Factor II (dependencies) and X (parity). |

**Note on "full list of DB entities":** because launch has no database, §4 lists (a) the **content entities** (the real data model, stored as files), (b) the **transient** contact message (never persisted), and (c) the **optional Phase 7 relational entities** with full field specs. If you want a database from day one, say so and Phase 0 and Phase 1 gain a migrations step.

---

## 1. Technical Architecture and Directory Structure

### 1.1 Layered architecture (dependency rule: arrows point inward only)

```
Presentation  (src/app, src/components)       React UI, routes, the API route adapter
      |
      v
Application   (src/server/application)        Use cases: GetProjects, SubmitContact, ...
      |
      v
Domain        (src/domain)                    Types, Zod schemas, pure rules. No I/O, no framework imports.
      ^
      |
Infrastructure (src/server/infrastructure)    Adapters: file content repo, Resend, Turnstile, logger
```

- Domain imports nothing from other layers.
- Application depends on **domain + interfaces (ports)** it defines, never on concrete adapters.
- Infrastructure implements the ports.
- Presentation calls application use cases. It never touches infrastructure directly.
- Wiring happens in exactly one place: the composition root (`src/server/container.ts`).
- Boundaries are enforced mechanically (ESLint `no-restricted-imports` rules in `eslint.config.mjs`, run in CI), not by convention.

### 1.2 Directory structure

```
myportfolio/
├─ .github/
│  ├─ workflows/ci.yml                 CI: verify and security jobs
│  ├─ dependabot.yml                   Weekly updates (TypeScript and @types/node majors ignored)
│  └─ PULL_REQUEST_TEMPLATE.md
├─ .editorconfig  .gitattributes  .gitignore  .nvmrc  .env.example
├─ eslint.config.mjs                   Lint rules, layer boundaries, no class inheritance
├─ next.config.ts                      Security headers, CSP, redirects from content/data/redirects.yaml
├─ postcss.config.mjs  tsconfig.json  vitest.config.ts
├─ package.json  package-lock.json
│
├─ content/                            YOUR CONTENT: the source of truth
│  ├─ projects/                        One MDX file per project
│  └─ data/                            profile, skills, experience, education, redirects (YAML)
├─ public/
│  ├─ resume.pdf                       Stable URL; the link is hidden when the file is absent
│  ├─ theme-init.js                    Applies the saved theme before first paint
│  └─ projects/<slug>/cover.png        Project cover images
├─ scripts/
│  └─ validate-content.mts             Validates content, files, and redirects; compiles every MDX file
├─ docs/                               These documents
│
├─ src/
│  ├─ instrumentation.ts               Startup hook
│  ├─ instrumentation-node.ts          Validates the environment; exits on a bad configuration
│  ├─ domain/                          PURE: no framework, no I/O
│  │  ├─ shared/                       result.ts, dates.ts
│  │  ├─ project/                      project.schema.ts, project.rules.ts
│  │  ├─ profile/                      profile.schema.ts (profile, skills, experience, education, redirects)
│  │  └─ contact/                      contact.schema.ts
│  ├─ server/                          Server code only
│  │  ├─ application/
│  │  │  ├─ ports/                     content-repository, mailer, spam-verifier, logger
│  │  │  └─ use-cases/                 content-queries.ts, submit-contact.ts
│  │  ├─ infrastructure/
│  │  │  ├─ content/                   fs-content-repository.ts
│  │  │  ├─ mail/                      resend-mailer.ts, console-mailer.ts
│  │  │  ├─ spam/                      turnstile-verifier.ts, noop-verifier.ts
│  │  │  └─ logging/                   stdout-logger.ts
│  │  ├─ config/env.server.ts          Validated environment
│  │  └─ container.ts                  Composition root
│  ├─ app/                             Routes (presentation)
│  │  ├─ layout.tsx  page.tsx  globals.css  error.tsx  not-found.tsx
│  │  ├─ projects/ (index and [slug])  about/  contact/  privacy/
│  │  ├─ api/contact/route.ts  api/health/route.ts  api/_lib/
│  │  ├─ sitemap.ts  robots.ts  icon.svg  favicon.ico  apple-icon.png
│  │  ├─ opengraph-image.tsx  twitter-image.tsx
│  │  └─ fonts/                        Geist and Geist Mono (Latin subset), self-hosted
│  ├─ components/                      ui, layout (header, footer, theme, icons), sections (cards, showcase, glance, frame, typing, clock, portrait, quick look), forms, mdx
│  ├─ lib/                             format-date, resume, seo, og-image, glance, tagline, initials, typing, clock, use-reduced-motion
│  └─ styles/tokens.css                Design tokens
└─ tests/
   ├─ unit/                            7 files, 63 tests
   └─ stubs/server-only.ts

Planned, not built: Dockerfile and compose files, Playwright end-to-end tests, Lighthouse CI,
and the optional database layer (see CI_CD_ROADMAP.md and SYSTEM_DESIGN.md).
```

### 1.3 Backend vs. frontend boundary

| Concern | Lives in | Rule |
|---|---|---|
| Backend | `src/server/**`, `src/app/api/**`, `src/domain/**` | Every file under `src/server` imports `server-only`, so it fails the build if pulled into client code. |
| Frontend | `src/components/**`, `src/app/**` (pages), `src/lib/**` | May import `domain` types and schemas only. Never `server/infrastructure`. |
| Shared | `src/domain/**` | Pure and isomorphic. The same Zod schema validates in the browser and on the server (DRY). |

---

## 2. Module Scaffolding Breakdown

Each module lists its **responsibility**, **public surface**, and **dependencies**.

### 2.1 Domain modules

| Module | Responsibility | Public surface | Depends on |
|---|---|---|---|
| `domain/project` | Project schema, derived types, rules (featured limit, publish filter) | `ProjectSchema`, `Project`, `selectPublished()`, `assertFeaturedLimit()` | zod |
| `domain/profile` | Profile, skills, experience, education schemas | Schemas and types | zod |
| `domain/contact` | Contact payload schema and sanitization rules | `ContactInputSchema`, `ContactInput`, `sanitizeHeaderValue()` | zod |
| `domain/shared` | `Result<T,E>` type, typed domain errors | `ok()`, `err()`, `DomainError` | none |

### 2.2 Application modules

| Module | Responsibility | Depends on |
|---|---|---|
| `ports/content-repository` | Interface: `listProjects()`, `getProjectBySlug()`, `getProfile()`, `getRedirects()` | domain |
| `ports/mailer` | Interface: `send(message): Promise<Result<void, MailError>>` | domain |
| `ports/spam-verifier` | Interface: `verify(token, remoteIp): Promise<Result<void, SpamError>>` | domain |
| `ports/logger`, `ports/clock` | Interfaces for observability and testable time | none |
| `use-cases/get-projects`, `get-project`, `get-profile` | Read content through the repository; apply domain rules | ports, domain |
| `use-cases/submit-contact` | Orchestrate: honeypot check, spam verification, validation, mail send, structured result | ports, domain |

### 2.3 Infrastructure modules

| Module | Implements | Notes |
|---|---|---|
| `fs-content-repository` + `mdx-parser` | `ContentRepository` | Reads files, parses frontmatter, validates with domain schemas, fails build on error |
| `resend-mailer` | `Mailer` | Uses send-only API key; maps provider errors to `MailError` (never leaks provider internals) |
| `console-mailer` | `Mailer` | Dev and test fake; prints to stdout |
| `turnstile-verifier` | `SpamVerifier` | Server-side token verification with timeout |
| `noop-verifier` | `SpamVerifier` | Local dev only; blocked in production by env validation |
| `stdout-logger` | `Logger` | Structured JSON to stdout (Twelve-Factor XI); redacts email and message bodies |

### 2.4 Presentation modules

| Module | Responsibility |
|---|---|
| `components/ui/*` | Stateless, accessible primitives; styled only through tokens |
| `components/layout/*` | Page shell; `MobileNav` is the only stateful piece (disclosure) and `ThemeToggle` the only consumer of theme state |
| `components/sections/*` | Compose primitives into page regions; receive data as props, never fetch |
| `components/forms/ContactForm` | Renders form; delegates behavior to `useContactForm` |
| `app/api/contact/route.ts` | Thin adapter: size-limit, JSON parse, call `submitContact`, map `Result` to HTTP status |
| `app/**/page.tsx` | Server Components: call use cases from the container, pass data to sections |

---

## 3. Design Patterns and Principle Enforcement

### 3.1 Patterns used

| Pattern | Where | Purpose |
|---|---|---|
| Ports and Adapters (Hexagonal) | `application/ports` + `infrastructure/*` | Vendor independence; testing with fakes |
| Repository | `ContentRepository` | Hides file storage; a CMS or DB could replace it without touching use cases |
| Use Case / Application Service | `use-cases/*` | One class or function per business operation |
| Composition Root | `server/container.ts` | Single place where adapters are chosen from config |
| Result type | `domain/shared/result.ts` | Explicit failure paths instead of exceptions for expected errors |
| Adapter | `api/contact/route.ts` | Translates HTTP to use case input and output |
| Custom hook (composition) | `useContactForm` | Reuses behavior without inheritance |
| Compound and slot composition | `Card`, `Section` | Flexible UI built from small parts |

### 3.2 SOLID, applied concretely

| Principle | Enforcement |
|---|---|
| **S**ingle Responsibility | Parser parses, schema validates, repository loads, mailer sends. A file that does two of these fails code review. |
| **O**pen/Closed | New email provider = new adapter file plus one line in the container. `submitContact` is unchanged. |
| **L**iskov Substitution | `ConsoleMailer` and `ResendMailer` honor the identical `Mailer` contract (same `Result` shape, same error types). A shared contract test suite runs against both. |
| **I**nterface Segregation | `Mailer` exposes only `send`. `SpamVerifier` exposes only `verify`. No "god" service interfaces. |
| **D**ependency Inversion | Use cases receive ports via constructor or function parameters. Only the container names concrete classes. Verified by the ESLint boundary rules. |

### 3.3 DRY, KISS, composition

| Principle | Enforcement |
|---|---|
| **DRY** | One Zod schema per entity gives both runtime validation and TypeScript type (`z.infer`). One `tokens.css` drives all styling. One `Container` and `Section` primitive for layout. `ContactInputSchema` is shared by client and server. |
| **KISS** | No state library, no ORM, no CMS service, no GraphQL. Every new dependency needs a written justification in the PR (what it replaces, why the platform cannot do it). |
| **Composition over inheritance** | Zero `class ... extends` in the codebase (lint rule). Shared behavior uses hooks and props; variants use a typed `variant` prop on primitives. |

### 3.4 Mechanical guardrails (so principles do not erode)

- ESLint `no-restricted-imports` (in `eslint.config.mjs`): forbids the domain importing anything, presentation importing infrastructure, and application importing infrastructure.
- ESLint `no-restricted-imports` and `no-restricted-syntax` (class inheritance banned).
- `import "server-only"` in all server modules.
- TypeScript `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`.
- Duplicate-code detector (jscpd) with a threshold in CI.
- PR template checklist referencing sections 3.2 and 3.3.

---

## 4. Entity Specifications

### 4.1 Content entities (launch data model; stored as files, validated by Zod)

#### Project (`content/projects/<slug>.mdx`, frontmatter)

| Field | Type | Req | Constraints |
|---|---|---|---|
| `slug` | string | derived | From filename; `^[a-z0-9]+(-[a-z0-9]+)*$`; unique across all projects; 3 to 60 chars |
| `title` | string | yes | 3 to 80 chars |
| `summary` | string | yes | 20 to 160 chars; reused for SEO description and cards |
| `role` | string | yes | 2 to 80 chars |
| `period.start` | date (ISO) | yes | Valid date, not in the future |
| `period.end` | date (ISO) | no | Must be ≥ `start`; absent means ongoing |
| `stack` | string[] | yes | 1 to 15 items, each 1 to 30 chars, unique |
| `status` | enum | yes | `draft` \| `published` \| `archived` |
| `featured` | boolean | no | Default `false`; at most 3 featured projects site-wide (cross-entity rule) |
| `order` | integer | no | ≥ 1; required if `featured` is true; unique among featured |
| `links.repo` | URL | no | HTTPS only |
| `links.demo` | URL | no | HTTPS only |
| `cover.src` | string | no | Path under `content/assets`; file must exist |
| `cover.alt` | string | conditional | **Required when `cover` present**; 5 to 140 chars |
| `publishedAt` | date (ISO) | yes | Used for ordering and sitemap `lastmod` |
| *body* | MDX | yes | Non-empty; sections: Problem, Approach, Outcome (convention, warned if missing) |

Cross-entity rules (checked by `assertFeaturedLimit` and the loader): unique slugs, ≤ 3 featured, unique featured `order`, every `cover.src` resolves.

#### Profile (`content/data/profile.yaml`, singleton)

| Field | Type | Req | Constraints |
|---|---|---|---|
| `name` | string | yes | 2 to 80 chars |
| `headline` | string | yes | Max 100 chars (for example, "Computer Science student seeking a software internship") |
| `bio` | string | yes | 50 to 600 chars |
| `location` | string | no | Max 80 chars |
| `availability` | string | no | Max 100 chars |
| `email` | string | yes | Valid email; the public contact address |
| `socials[]` | array | no | Each: `label` (string), `url` (HTTPS URL) |
| `resume.updatedAt` | date | yes | Shown beside the download link |

#### Skill (`content/data/skills.yaml`, list)

| Field | Type | Req | Constraints |
|---|---|---|---|
| `category` | string | yes | e.g. "Languages", "Frameworks", "Tools" |
| `items[]` | string[] | yes | 1 to 20 items, unique within the category |

#### Experience (`content/data/experience.yaml`, list)

| Field | Type | Req | Constraints |
|---|---|---|---|
| `organization` | string | yes | 2 to 100 chars |
| `title` | string | yes | 2 to 100 chars |
| `start` / `end` | date | yes / no | `end` ≥ `start`; absent `end` means current |
| `highlights[]` | string[] | yes | 1 to 6 items, each ≤ 200 chars |

#### Education (`content/data/education.yaml`, list)

| Field | Type | Req | Constraints |
|---|---|---|---|
| `institution` | string | yes | 2 to 120 chars |
| `program` | string | yes | 2 to 120 chars |
| `start` / `end` | date | yes / no | `end` ≥ `start`; absent means in progress |
| `notes` | string | no | Max 300 chars |

#### Redirect (`content/data/redirects.yaml`, list)

| Field | Type | Req | Constraints |
|---|---|---|---|
| `from` | string | yes | Path beginning with `/`; unique; must not match a live route |
| `to` | string | yes | Path beginning with `/`, or HTTPS URL; no redirect chains or loops (validated) |
| `permanent` | boolean | no | Default `true` (308) |

### 4.2 Transient entity (never persisted)

#### ContactMessage (HTTP payload only)

| Field | Type | Req | Constraints |
|---|---|---|---|
| `name` | string | yes | 2 to 80 chars; control characters and newlines stripped |
| `email` | string | yes | Valid email; max 254 chars; newlines rejected |
| `message` | string | yes | 10 to 2000 chars |
| `turnstileToken` | string | yes | Non-empty; verified server-side |
| `website` | string | honeypot | Must be empty; if filled, silently succeed and send nothing |

Request body limit: 8 KB. Content type must be `application/json`.

### 4.3 Optional Phase 7 relational entities (PostgreSQL, not built at launch)

Built only if you opt in. All writes are transactional; all constraints live in the database as well as the application (defense in depth).

#### `guestbook_entries`

| Column | Type | Constraints |
|---|---|---|
| `id` | `uuid` | PK, default `gen_random_uuid()` |
| `display_name` | `varchar(60)` | NOT NULL, CHECK length ≥ 2 |
| `message` | `varchar(280)` | NOT NULL, CHECK length ≥ 2 |
| `status` | `text` | NOT NULL, default `'pending'`, CHECK in (`pending`, `approved`, `rejected`) |
| `ip_hash` | `char(64)` | NULL; salted SHA-256 for rate limiting only; salt from env |
| `created_at` | `timestamptz` | NOT NULL, default `now()` |
| `moderated_at` | `timestamptz` | NULL; CHECK (`moderated_at` IS NOT NULL OR `status` = 'pending') |

Indexes: `(status, created_at DESC)` for the public listing of approved entries.

#### `page_view_counters`

| Column | Type | Constraints |
|---|---|---|
| `project_slug` | `text` | PK; matches slug pattern via CHECK |
| `views` | `bigint` | NOT NULL, default 0, CHECK `views >= 0` |
| `updated_at` | `timestamptz` | NOT NULL, default `now()` |

Increment is a single atomic statement (`UPDATE ... SET views = views + 1`), never read-modify-write in application code.

#### Database roles (least privilege)

| Role | Grants |
|---|---|
| `app_rw` (runtime) | SELECT, INSERT on `guestbook_entries`; SELECT, INSERT, UPDATE on `page_view_counters`; no DDL, no DELETE |
| `migrator` (CI only) | DDL for migrations; credentials never present in the runtime environment |

Moderation (status changes) runs as a manual admin script using a separate role, inside a transaction. Migrations are versioned SQL files in the repo.

---

## 5. Data Flow Strategy

### 5.1 Read path (content): build-time, one-directional

```
MDX/YAML files
   -> FsContentRepository (parse + Zod validate; build fails on invalid content)
   -> use case (apply domain rules, e.g. only status=published)
   -> Server Component page (generateStaticParams for /projects/[slug])
   -> pre-rendered HTML on CDN
```

- No client-side fetching for content. There is nothing to loading-spin on.
- Pages are fully static; content changes ship via a new deploy (Git commit to build to release).
- Only `published` projects reach pages, sitemap, and static params, enforced in one use case.

### 5.2 Write path (contact): the only runtime API

```
ContactForm (client)
   -> local validation with shared ContactInputSchema (instant feedback)
   -> POST /api/contact  (JSON, with Turnstile token)
   -> route adapter: size limit -> parse -> submitContact use case
        1. honeypot check
        2. SpamVerifier.verify
        3. ContactInputSchema.parse (authoritative server validation)
        4. sanitize header-bound values
        5. Mailer.send
   -> Result -> HTTP mapping -> UI state
```

**HTTP contract**

| Status | Body | Meaning |
|---|---|---|
| 200 | `{ "ok": true }` | Sent (also returned for honeypot hits) |
| 400 | `{ "ok": false, "code": "BAD_REQUEST" }` | Malformed JSON, wrong content type, or spam check failed |
| 413 | `{ "ok": false, "code": "TOO_LARGE" }` | Body over limit |
| 422 | `{ "ok": false, "code": "VALIDATION", "errors": { "<field>": "<message>" } }` | Field errors mapped back to inputs |
| 429 | `{ "ok": false, "code": "RATE_LIMITED" }` + `Retry-After` | Platform rate limit |
| 502 | `{ "ok": false, "code": "DELIVERY_FAILED" }` | Mail provider failure; UI shows the direct-email fallback |

Responses are `Cache-Control: no-store`. Provider names and raw errors are never returned.

### 5.3 State management (single source of truth per concern)

| State | Owner | Scope | Notes |
|---|---|---|---|
| Content | Files in Git, loaded at build | Global, read-only | The only copy; never duplicated into client state |
| Theme (`light`/`dark`/`system`) | `ThemeProvider` | Global | One persisted key; an inline pre-hydration script prevents a flash of wrong theme; respects `prefers-color-scheme` |
| Mobile nav open/closed | `MobileNav` component | Local | Closes on route change and Escape |
| Contact form (values, errors, status) | `useContactForm` (`useReducer`) | Local | States: `idle` → `submitting` → `success` or `error`; duplicate submits ignored while submitting |
| Server data caching | None needed | n/a | No state library such as SWR or React Query; there is no client data fetching |

### 5.4 Caching strategy

| Resource | Policy |
|---|---|
| Static HTML | Served from CDN; replaced atomically on each deploy |
| Hashed JS/CSS/image assets | `Cache-Control: public, max-age=31536000, immutable` |
| `resume.pdf` | Short max-age with revalidation, since its URL is stable |
| `/api/contact` | `no-store`; never cached |
| Fonts | Self-hosted, hashed, immutable |

---

## 6. Sequenced Implementation Backlog

**Status at 1 Dec 2026** (the task tables below are the original plan; this table says what happened):

| Phase | Status | Notes |
|---|---|---|
| 0. Foundations | Done (thin) | Repo, CI (verify and security jobs), tokens, layout shell, security headers, environment validation. Not done: branch protection, SHA-pinned actions. |
| 1. Domain and content | Done | Schemas, rules, file repository, content validator (also compiles MDX), read-side queries. |
| 2. Core pages | Done | Home, Projects, Project detail, About, Contact, Privacy, 404, error; redirects from YAML; the résumé link appears only when the file exists. |
| 3. Contact | Done | Form, API route, Resend and Turnstile adapters with local fakes, tests. Rate limiting is not configured (platform setting). |
| 4. Discoverability and quality | Partly done | SEO metadata, sitemap, robots, favicon, and share image done. Analytics not built; Lighthouse and the accessibility audit not run. |
| 5. Hardening and release | Partly done | Live on Vercel. Container and VPS tasks deferred; the CSP still allows inline scripts. |
| 6. Operations | Not built | Uptime alerts, scheduled checks, and a secret-rotation drill. |
| 7. Optional database | Deferred | Decision Q1: no database. |

Not adopted: Prettier, dependency-cruiser, jscpd, Playwright (yet), Lighthouse CI (yet).

Each task has an ID, an acceptance criterion (AC), and dependencies. A phase is complete only when its **exit gate** passes in CI.

### Phase 0: Foundations
| ID | Task | AC | Deps |
|---|---|---|---|
| 0.1 | Init repo, npm, Node pin, TypeScript strict | `npm run build` succeeds on empty app | none |
| 0.2 | ESLint with layer rules (Prettier and dependency-cruiser were not adopted) | A deliberate boundary violation fails lint (proven by a fixture test) | 0.1 |
| 0.3 | CI pipeline (install, lint, type check, test, build) | Pipeline green on PR | 0.2 |
| 0.4 | Env modules with Zod; `.env.example` | App refuses to start with missing required variable; public and server vars separated | 0.1 |
| 0.5 | Security headers and CSP in `next.config.ts` | Header check script passes | 0.1 |
| 0.6 | Design tokens, global styles, font loading | Tokens render in light and dark; contrast check passes | 0.1 |
| 0.7 | Layout shell: SkipLink, Header, Footer, MobileNav, ThemeToggle | Keyboard-only navigation works; axe has zero critical issues | 0.6 |
| **Gate** | Empty shell deploys to preview | CI and preview green | |

### Phase 1: Domain and Content Pipeline
| ID | Task | AC | Deps |
|---|---|---|---|
| 1.1 | Domain schemas (project, profile, skills, experience, education, redirect, contact) | Unit tests cover valid and invalid cases for every field in §4 | 0.1 |
| 1.2 | Cross-entity rules (featured limit, unique slugs/order, redirect loops) | Each rule has a failing-fixture test | 1.1 |
| 1.3 | `ContentRepository` port and `FsContentRepository` + MDX parser | Loads fixtures; invalid content produces a precise error naming file and field | 1.1 |
| 1.4 | `scripts/validate-content.mts`, wired into CI | Invalid fixture fails CI | 1.3 |
| 1.5 | Use cases: get-projects, get-project, get-profile | Drafts never returned; covered by unit tests with a fake repo | 1.3 |
| 1.6 | Composition root | One place selects adapters from env | 1.5, 0.4 |
| **Gate** | Content validated end to end in CI | | |

### Phase 2: Core Pages
| ID | Task | AC | Deps |
|---|---|---|---|
| 2.1 | UI primitives (Button, Link, Card, Tag, Heading, FormField, Container) | Each has a11y test; focus ring visible; 44px targets | 0.7 |
| 2.2 | MDX component map (figure requires alt) | MDX image without alt fails build | 1.3 |
| 2.3 | Home page (Hero, FeaturedProjects) | One primary CTA; one H1 | 1.5, 2.1 |
| 2.4 | Projects index and detail (static params) | Draft slug returns 404; metadata per page | 1.5, 2.2 |
| 2.5 | About page | Skills, experience, education render from data files | 1.5 |
| 2.6 | Résumé link and updated date | Stable URL works | 1.5 |
| 2.7 | Redirects wired from `redirects.yaml` | Old slug returns 308 to new | 1.2 |
| **Gate** | All pages mobile-first, axe clean, no horizontal scroll at 320px | | |

### Phase 3: Contact Feature
| ID | Task | AC | Deps |
|---|---|---|---|
| 3.1 | Ports and fakes: `Mailer`, `SpamVerifier` | Contract tests defined | 1.1 |
| 3.2 | `submitContact` use case | Every row of the edge-case table in the `REQUIREMENTS.md` §7 has a test | 3.1 |
| 3.3 | Adapters: Resend, Turnstile (plus console and noop for dev) | Contract tests pass for real and fake adapters; noop blocked in production | 3.1 |
| 3.4 | Route handler adapter | Status mapping matches §5.2; body limit enforced | 3.2 |
| 3.5 | `ContactForm` and `useContactForm` | Inline errors, live-region announcements, focus management, double-submit guarded | 2.1 |
| 3.6 | Platform rate limiting configured | 429 returned past threshold | 3.4 |
| **Gate** | E2E: success path, validation error, provider failure, honeypot | | |

### Phase 4: Discoverability and Quality
| ID | Task | AC | Deps |
|---|---|---|---|
| 4.1 | SEO: metadata, Open Graph images, sitemap, robots, canonical | Valid social previews; sitemap lists only published pages | Phase 2 |
| 4.2 | Privacy-friendly analytics, CSP-allow-listed | No cookies set; no consent banner needed | 0.5 |
| 4.3 | Performance tuning (images, fonts, JS budget) | Lighthouse mobile ≥ 95; LCP < 2.5s, CLS < 0.1, INP < 200ms | Phase 2 |
| 4.4 | Accessibility audit (automated and manual keyboard and screen-reader pass) | WCAG 2.2 AA checklist signed off | Phase 3 |
| **Gate** | Budgets enforced in CI | | |

### Phase 5: Hardening and Release
| ID | Task | AC | Deps |
|---|---|---|---|
| 5.1 | Security review: headers graded, secrets scan, dependency audit | No high-severity findings | Phase 4 |
| 5.2 | Production env configured; scoped keys verified (send-only) | Least-privilege checklist complete | 5.1 |
| 5.3 | Custom domain, HTTPS, redirect to canonical host | HSTS active | 5.2 |
| 5.4 | Container image built and smoke-tested (§9) | Runs as non-root; health check passes | 5.2 |
| 5.5 | Content: real projects, résumé, final copy | At least 2 published projects | Phase 2 |
| **Gate** | Production release from `main` | | |

### Phase 6: Operations
| ID | Task | AC | Deps |
|---|---|---|---|
| 6.1 | Uptime check and error alerting | Alert fires on forced failure | 5.3 |
| 6.2 | Dependency update automation, minimal permissions | Weekly PRs appear and CI-validate | 5.1 |
| 6.3 | Scheduled link check | Broken external link opens a notice | 1.4 |
| 6.4 | README, runbook, and a "how to add a project" guide | A new project can be added using only the guide | 5.5 |

### Phase 7 (optional): Relational Extras
| ID | Task | AC | Deps |
|---|---|---|---|
| 7.1 | Provision PostgreSQL; create `migrator` and `app_rw` roles | Runtime role cannot run DDL (tested) | 5.2 |
| 7.2 | Versioned migrations for §4.3 entities | Apply and rollback verified on a clean database | 7.1 |
| 7.3 | Repository ports and adapters for guestbook and counters | Integration tests against a real database | 7.2 |
| 7.4 | Guestbook UI and moderation script | Entries `pending` until approved; all moderation transactional | 7.3 |
| 7.5 | View counters with atomic increment | Concurrent increments produce an exact count (tested) | 7.3 |

---

## 7. Assumptions and Constraints (Out of Scope)

### Assumptions
1. You are the sole editor; Git is the content management tool.
2. Contact messages are emailed only and not stored.
3. English only at launch.
4. Deployment target is Vercel for launch, with a container image as a portable fallback.
5. One project (Grade Checker) is published at launch; two more may be added later.
6. Domain and email sender are verified before Phase 5.

### Constraints
- All configuration comes from environment variables; none committed.
- No secrets are ever shipped to the browser except the public Turnstile site key.
- Only `published` content is ever exposed.
- Every dependency requires written justification.

### Out of scope (launch)
- Admin UI, authentication, user accounts, roles
- Visual CMS or headless CMS service
- Internationalization and localization
- Comments, newsletters, or e-commerce
- Storing contact submissions
- Server-side session handling
- Real-time features
- A database (until Phase 7, by explicit opt-in)

---

## 8. Testing Strategy

### 8.1 Pyramid and tooling

| Level | Tooling | Scope | Runs |
|---|---|---|---|
| Static | TypeScript, ESLint (including layer boundaries) | Types, style, layer boundaries | Every commit |
| Unit | Vitest | Domain schemas and rules, use cases with fakes, utilities, hooks | Every commit |
| Component | Vitest + Testing Library + axe | UI primitives and sections: rendering, keyboard, ARIA | Every commit |
| Integration | Vitest | Content pipeline against fixture directory; `/api/contact` route with fake adapters; adapter contract tests | Every PR |
| E2E | Playwright (Chromium, Firefox, WebKit; mobile and desktop viewports) | Critical journeys | Every PR against the preview deploy |
| Accessibility | axe via Playwright on every route; manual keyboard and screen-reader pass | WCAG 2.2 AA | Every PR (automated); pre-release (manual) |
| Performance | Lighthouse CI | Budgets from the `REQUIREMENTS.md` §4 | Every PR |
| Security | Dependency audit, secret scanning, security header check | Supply chain and configuration | Every PR and weekly |

### 8.2 Unit tests (examples that must exist)

- Each Zod schema: every constraint in §4 has an accepting and a rejecting case.
- `assertFeaturedLimit`: 3 passes, 4 fails; duplicate `order` fails.
- `selectPublished`: drafts and archived excluded.
- `sanitizeHeaderValue`: strips CR, LF, and control characters.
- `submitContact` with fake ports: honeypot, spam failure, validation failure, mail failure, success, and verification that mail is never sent on failure paths.
- `useContactForm` reducer: valid state transitions only; duplicate submit ignored.

### 8.3 Integration tests

- **Content pipeline:** a directory of valid and invalid fixtures; assert exact error messages (file and field named); duplicate slugs, missing alt, and redirect loops fail.
- **Contact route:** drives the real handler with fake adapters; asserts status codes and bodies from §5.2, `no-store` header, 413 on oversized body, 400 on wrong content type.
- **Adapter contract suite:** one shared suite run against `ResendMailer` (mocked HTTP) and `ConsoleMailer` to prove Liskov substitutability; likewise for `SpamVerifier` implementations.
- **Phase 7 only:** repository tests against a real PostgreSQL instance, including constraint violations and concurrent increment correctness.

### 8.4 End-to-end journeys

| Journey | Assertions |
|---|---|
| Recruiter skim | Home loads; click a featured project; detail shows role, stack, outcome; résumé download works |
| Mobile navigation | At 360px: no horizontal scroll; menu opens, traps nothing, closes on Escape and route change |
| Theme | Follows system preference; toggle persists across reload; no flash of wrong theme |
| Contact success | Fill, pass bot check (test key), submit; success announced; focus moved |
| Contact validation | Errors appear beside fields; announced; values preserved |
| Contact provider failure | Mock 502; friendly message plus direct-email fallback shown |
| Draft protection | Draft slug returns 404 and is absent from sitemap |
| Redirect | Old URL returns 308 to new |
| Keyboard only | Entire site operable with Tab, Enter, Space, and Escape; focus always visible |

### 8.5 Quality gates (block merge)

- 100% of content and domain validation rules covered by tests
- Coverage thresholds on `domain` and `application` (target ≥ 90%), measured but not gamed
- Zero critical or serious axe violations
- Lighthouse budgets met
- No layer-boundary violations
- No high-severity dependency vulnerabilities

---

## 9. Deployment and Packaging Strategy

**Status:** deployed on Vercel (Target A in `CI_CD_ROADMAP.md`), with a pull-request preview for every branch. Containers, the registry, and the VPS path below are a plan, not built.

### 9.1 Pipeline (Twelve-Factor V: build, release, run)

```
PR -> install (lockfile, frozen) -> validate content -> lint/types/dep-cruise
   -> unit + component + integration -> build -> preview deploy
   -> E2E + a11y + Lighthouse + security checks -> review -> merge to main
   -> build once -> production release (same artifact promoted)
```

- Production deploys only from `main`; previews for every PR with fake or test keys.
- Build produces an immutable artifact; configuration is injected at release, never baked into the build (except public `NEXT_PUBLIC_*` values).
- Rollback = redeploy the previous release.

### 9.2 Environments

| Environment | Purpose | Mail | Bot check |
|---|---|---|---|
| Local | Development | `ConsoleMailer` | `NoopVerifier` (blocked in production by env validation) |
| Preview | Per-PR review | Test inbox or console | Turnstile test keys |
| Production | Live site | Resend, send-only key | Turnstile production keys |

### 9.3 Configuration (Twelve-Factor III)

| Variable | Scope | Notes |
|---|---|---|
| `SITE_URL` | build | Canonical URL |
| `CONTACT_TO_EMAIL`, `CONTACT_FROM_EMAIL` | server | Verified sender and destination |
| `RESEND_API_KEY` | server | Send-only |
| `TURNSTILE_SECRET_KEY` | server | |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | public | Safe to expose |
| `NEXT_PUBLIC_ANALYTICS_DOMAIN` | public | |
| `DATABASE_URL` | server | **Phase 7 only**; runtime role credentials |
| `IP_HASH_SALT` | server | **Phase 7 only** |

Startup validation (`env.server.ts`) fails fast with a readable message. Secrets live only in the host's secret store, never in Git, logs, or the client bundle.

### 9.4 Packaging

**Primary: Vercel.** Zero-config, CDN, serverless route, preview deploys. Secrets managed per environment.

**Portable fallback: container.** Next.js `output: "standalone"`, multi-stage Dockerfile:

1. *deps* stage: install with frozen lockfile.
2. *build* stage: validate content, build.
3. *runtime* stage: minimal base image, copy standalone output only, **run as non-root user**, read-only filesystem where possible, `HEALTHCHECK` on a lightweight route, listens on `PORT` (Twelve-Factor VII), logs to stdout, handles SIGTERM for graceful shutdown (IX).

Image is tagged with the Git SHA, scanned for vulnerabilities in CI, and contains no secrets.

### 9.5 Release and operations checklist

- [ ] Security headers verified (CSP, HSTS, nosniff, referrer policy, permissions policy, frame-ancestors)
- [ ] Secrets scoped to least privilege; send-only mail key confirmed
- [ ] Custom domain with HTTPS; non-canonical hosts redirect
- [ ] Sitemap submitted; social previews verified
- [ ] Uptime and error alerting active
- [ ] Rollback procedure tested once
- [ ] Runbook and "add a project" guide published in the repo

---

## 10. Open Items Needed Before Phase 5

1. Domain name and DNS access
2. Verified sender domain for email
3. Final list of launch projects (and any under NDA)
4. Public contact email and social links
5. Brand preferences (colors, fonts, logo) overriding the default tokens
6. Decision: stay database-free, or opt into Phase 7
