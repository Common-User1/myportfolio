# SYSTEM_DESIGN.md

**Project:** Personal Portfolio (internship and job applications)
**Status:** v1.1, reviewed 1 Dec 2026. The site runs as **Profile A** (no database, no stored messages), so §3 (the relational schema) and the guestbook and view counters are **deferred, not built**. Answered questions are marked in §6. Decisions are logged in [`DECISIONS_AND_CORRECTIONS.md`](DECISIONS_AND_CORRECTIONS.md), which wins on any conflict.
**Companion documents:** [`REQUIREMENTS.md`](REQUIREMENTS.md), `TECHNICAL_PLAN.md`
**Scope of this document:** the "what and why" of the system: business workflow, data, rules, and constraints. `TECHNICAL_PLAN.md` remains the "how and in what order."

**Where this document refines `TECHNICAL_PLAN.md`:** §4.3 there described the optional database tables briefly. §3 below is the complete schema and **supersedes** it. The main change is that `page_view_counters` is keyed by a foreign key to `projects` in the full schema, with a documented slug-keyed variant for the hybrid profile.

---

## 1. Business Workflow: Real World vs. Digitized

### 1.1 The real-world process (what actually happens today)

A student or early-career candidate applies for roles and tries to prove ability to people who spend very little time on each applicant.

| # | Real-world step | Typical pain |
|---|---|---|
| 1 | Candidate prepares a one-page résumé, often a different version per application | Versions drift; the wrong one gets sent; links die |
| 2 | Candidate emails or uploads the résumé to a portal | The recruiter sees a flat document with no evidence of real work |
| 3 | Recruiter skims for 1 to 2 minutes, often on a phone | Long documents and unlabeled links get skipped |
| 4 | Recruiter wants proof: asks for code samples, repository links, or a demo | Back-and-forth delay; candidate scrambles to find material |
| 5 | Recruiter shortlists, then contacts the candidate | Contact details are buried or outdated |
| 6 | Candidate replies, schedules, and follows up | Spam and missed messages; no record of which application led to a visit |
| 7 | Candidate updates the résumé and project list after finishing new work | Updates are manual in several places |

### 1.2 The target digitized flow

| # | Digitized step | System support | Improvement over real world |
|---|---|---|---|
| 1 | Candidate maintains **one** source of truth (content files) | Validated content pipeline; one résumé at a stable URL with a visible updated date | No version drift; links checked automatically |
| 2 | Candidate puts **one URL** on every résumé and application | Fast static site, mobile-first | Recruiter sees real work in one click |
| 3 | Recruiter lands on Home | Headline, featured work (max 3), one primary call to action | Skim-friendly: value visible within seconds |
| 4 | Recruiter opens a project | Problem, role, stack, outcome, repo and demo links | Evidence delivered without a follow-up email |
| 5 | Recruiter downloads the résumé or contacts the candidate | Résumé link with date; contact form plus direct email | Two low-friction paths; fallback if the form fails |
| 6 | Candidate receives the message | Spam-protected, validated, emailed to inbox | Fewer junk messages; no data stored unnecessarily |
| 7 | Candidate sees which applications drive visits | Privacy-friendly analytics | Data on what works, no cookies |
| 8 | Candidate adds a project | One content file, validated at build, deployed automatically | Update takes minutes; invalid content cannot go live |

### 1.3 Actors and their goals

| Actor | Goal | Access |
|---|---|---|
| Recruiter / hiring manager (anonymous visitor) | Judge fit quickly; reach the candidate | Read-only public site; may submit the contact form |
| Peer / collaborator (anonymous visitor) | Explore work; get in touch | Same as above |
| Owner (you) | Present work, receive messages, keep content current | Git repository, hosting dashboard, email inbox |
| Spam bot / attacker | Abuse form or endpoints | Denied by controls in §5 |
| Third-party services (email provider, bot check) | Deliver mail, verify humans | Scoped credentials only |

### 1.4 Workflow states

**Project lifecycle**

```
draft --(publish)--> published --(retire)--> archived
  ^                      |
  +------(unpublish)-----+
```
- `draft`: invisible everywhere (pages, sitemap, search previews).
- `published`: public and indexed.
- `archived`: removed from listings and sitemap; **URL still resolves** or redirects, so shared links never break.

**Guestbook entry lifecycle (optional feature)**

```
pending --(approve)--> approved
   |
   +-------(reject)--> rejected
```
`approved` and `rejected` are terminal. Changing a decision requires an explicit, logged re-open action (see open question Q9).

---

## 2. Core Tech Stack Overview

| Layer | Choice | Role | Principle served |
|---|---|---|---|
| Language | TypeScript (strict) | One language across domain, server, and UI | DRY (shared types and schemas) |
| Framework | Next.js (App Router) | Static generation, routing, one serverless endpoint | KISS |
| Styling | Tailwind CSS over CSS-variable design tokens | Mobile-first utilities; tokens for light and dark | DRY, accessibility |
| Validation | Zod | One schema yields runtime validation and static type | Single source of truth |
| Content | MDX plus YAML files in Git | Projects and profile data | Durability, versioning, zero infrastructure |
| Email | Resend (behind a `Mailer` port) | Deliver contact messages | Dependency inversion; PoLP (send-only key) |
| Bot protection | Cloudflare Turnstile (behind a `SpamVerifier` port) | Reject automated submissions | Secure by default |
| Hosting | Vercel (primary), container image (fallback) | CDN, serverless, previews | Twelve-Factor |
| Database (optional, Phase 7) | PostgreSQL | Guestbook and view counters only (hybrid), or full content (not recommended) | ACID where relational data exists |
| Testing | Vitest, Testing Library, Playwright, axe, Lighthouse CI | Unit to E2E, accessibility, performance | Quality gates |
| CI/CD | Git-hosted pipeline | Validate, test, build, deploy | Twelve-Factor V |

### 2.1 Deployment profiles for data

**Selected for launch: Profile A.** Profiles B and C stay documented for a future decision.

| Profile | What is stored where | Recommended |
|---|---|---|
| **A: Launch (no database)** | All content in Git files; contact messages not stored | **Yes, for launch** |
| **B: Hybrid** | Content in Git; PostgreSQL holds only `guestbook_entries` and `page_view_counters` | Yes, if you opt into Phase 7 |
| **C: Full relational** | All tables in §3 in PostgreSQL; MDX bodies in a text column | No: adds a CMS-style editing problem you do not have |

---

## 3. Complete Database Schema (PostgreSQL)

The schema below is the **canonical relational model** of the system's data. In Profile A it documents the shape the file-based content must satisfy (the Zod schemas mirror it exactly). In Profile B only tables 13 and 14 are deployed. In Profile C all tables are deployed.

### 3.1 Conventions

- Primary keys: `uuid` default `gen_random_uuid()` for entities that are referenced externally; `smallint` identity for small lookup tables; natural keys where truly immutable.
- All timestamps are `timestamptz` stored in UTC. Calendar-only facts (project dates, education dates) use `date`.
- Text bounds use `varchar(n)` plus `CHECK` constraints for minimum lengths.
- Every foreign key states its `ON DELETE` behavior deliberately.
- Constraints live in the **database as well as the application** (defense in depth).
- Names are `snake_case`, tables plural.

### 3.2 Entity relationship overview

```
profile (singleton) 1 ──< social_links

technology_categories 1 ──< technologies >──< projects   (via project_technologies)
                                                |
                                                +──< project_links
                                                +──1 page_view_counters

experiences 1 ──< experience_highlights
education   (standalone)
redirects   (standalone)
guestbook_entries (standalone)
```

### 3.3 DDL

```sql
-- ============================================================
-- 1. profile (singleton)
-- ============================================================
CREATE TABLE profile (
  id                smallint     PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  name              varchar(80)  NOT NULL CHECK (char_length(name) >= 2),
  headline          varchar(100) NOT NULL CHECK (char_length(headline) >= 5),
  bio               varchar(600) NOT NULL CHECK (char_length(bio) >= 50),
  location          varchar(80),
  availability      varchar(100),
  email             varchar(254) NOT NULL
                    CHECK (email ~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  resume_updated_at date         NOT NULL,
  updated_at        timestamptz  NOT NULL DEFAULT now()
);

-- ============================================================
-- 2. social_links
-- ============================================================
CREATE TABLE social_links (
  id        smallint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  profile_id smallint NOT NULL DEFAULT 1
            REFERENCES profile(id) ON DELETE CASCADE,
  label     varchar(40)  NOT NULL CHECK (char_length(label) >= 2),
  url       varchar(2048) NOT NULL CHECK (url ~* '^https://'),
  position  smallint NOT NULL CHECK (position BETWEEN 1 AND 10),
  UNIQUE (profile_id, position),
  UNIQUE (profile_id, label)
);

-- ============================================================
-- 3. technology_categories
-- ============================================================
CREATE TABLE technology_categories (
  id        smallint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name      varchar(40) NOT NULL CHECK (char_length(name) >= 2),
  position  smallint    NOT NULL CHECK (position >= 1)
);
CREATE UNIQUE INDEX ux_technology_categories_name ON technology_categories (lower(name));
CREATE UNIQUE INDEX ux_technology_categories_position ON technology_categories (position);

-- ============================================================
-- 4. technologies  (one table serves BOTH project stack tags
--    and the About-page skills list: DRY)
-- ============================================================
CREATE TABLE technologies (
  id          smallint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name        varchar(30) NOT NULL CHECK (char_length(name) >= 1),
  category_id smallint    REFERENCES technology_categories(id) ON DELETE SET NULL,
  position    smallint    CHECK (position >= 1)  -- order within category on the About page
);
CREATE UNIQUE INDEX ux_technologies_name ON technologies (lower(name));
CREATE INDEX ix_technologies_category ON technologies (category_id, position)
  WHERE category_id IS NOT NULL;
-- Rule: a technology is shown in the Skills list iff category_id IS NOT NULL.

-- ============================================================
-- 5. projects
-- ============================================================
CREATE TABLE projects (
  id              uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
  slug            varchar(60)  NOT NULL
                  CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND char_length(slug) >= 3),
  title           varchar(80)  NOT NULL CHECK (char_length(title) >= 3),
  summary         varchar(160) NOT NULL CHECK (char_length(summary) >= 20),
  role            varchar(80)  NOT NULL CHECK (char_length(role) >= 2),
  period_start    date         NOT NULL,
  period_end      date,
  status          text         NOT NULL DEFAULT 'draft'
                  CHECK (status IN ('draft', 'published', 'archived')),
  featured        boolean      NOT NULL DEFAULT false,
  featured_order  smallint,
  cover_src       varchar(255),
  cover_alt       varchar(140),
  body_mdx        text         NOT NULL CHECK (char_length(body_mdx) > 0),
  published_at    timestamptz,
  created_at      timestamptz  NOT NULL DEFAULT now(),
  updated_at      timestamptz  NOT NULL DEFAULT now(),

  CONSTRAINT ck_projects_period      CHECK (period_end IS NULL OR period_end >= period_start),
  CONSTRAINT ck_projects_cover_alt   CHECK (cover_src IS NULL
                                            OR (cover_alt IS NOT NULL AND char_length(cover_alt) >= 5)),
  -- featured <=> has an order; order limited to 1..3 => at most 3 featured, by construction
  CONSTRAINT ck_projects_featured    CHECK (
                                       (featured AND featured_order BETWEEN 1 AND 3)
                                       OR (NOT featured AND featured_order IS NULL)),
  -- only published projects may be featured
  CONSTRAINT ck_projects_feat_pub    CHECK (NOT featured OR status = 'published'),
  -- published projects must carry a publication time
  CONSTRAINT ck_projects_published   CHECK (status <> 'published' OR published_at IS NOT NULL)
);
CREATE UNIQUE INDEX ux_projects_slug ON projects (slug);
CREATE UNIQUE INDEX ux_projects_featured_order ON projects (featured_order) WHERE featured;
CREATE INDEX ix_projects_public_listing ON projects (published_at DESC) WHERE status = 'published';
CREATE INDEX ix_projects_status ON projects (status);

-- ============================================================
-- 6. project_technologies  (many-to-many, ordered)
-- ============================================================
CREATE TABLE project_technologies (
  project_id    uuid     NOT NULL REFERENCES projects(id)     ON DELETE CASCADE,
  technology_id smallint NOT NULL REFERENCES technologies(id) ON DELETE RESTRICT,
  position      smallint NOT NULL CHECK (position BETWEEN 1 AND 15),  -- caps stack at 15
  PRIMARY KEY (project_id, technology_id),
  UNIQUE (project_id, position)
);
CREATE INDEX ix_project_technologies_tech ON project_technologies (technology_id);

-- ============================================================
-- 7. project_links
-- ============================================================
CREATE TABLE project_links (
  id          uuid          PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id  uuid          NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  kind        text          NOT NULL CHECK (kind IN ('repo', 'demo')),
  url         varchar(2048) NOT NULL CHECK (url ~* '^https://'),
  UNIQUE (project_id, kind)
);

-- ============================================================
-- 8. experiences
-- ============================================================
CREATE TABLE experiences (
  id            uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
  organization  varchar(100) NOT NULL CHECK (char_length(organization) >= 2),
  title         varchar(100) NOT NULL CHECK (char_length(title) >= 2),
  start_date    date         NOT NULL,
  end_date      date,
  CONSTRAINT ck_experiences_period CHECK (end_date IS NULL OR end_date >= start_date)
);
CREATE INDEX ix_experiences_recent ON experiences (start_date DESC);

-- ============================================================
-- 9. experience_highlights
-- ============================================================
CREATE TABLE experience_highlights (
  id             uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
  experience_id  uuid         NOT NULL REFERENCES experiences(id) ON DELETE CASCADE,
  body           varchar(200) NOT NULL CHECK (char_length(body) >= 5),
  position       smallint     NOT NULL CHECK (position BETWEEN 1 AND 6),  -- caps at 6
  UNIQUE (experience_id, position)
);

-- ============================================================
-- 10. education
-- ============================================================
CREATE TABLE education (
  id           uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
  institution  varchar(120) NOT NULL CHECK (char_length(institution) >= 2),
  program      varchar(120) NOT NULL CHECK (char_length(program) >= 2),
  start_date   date         NOT NULL,
  end_date     date,
  notes        varchar(300),
  CONSTRAINT ck_education_period CHECK (end_date IS NULL OR end_date >= start_date)
);
CREATE INDEX ix_education_recent ON education (start_date DESC);

-- ============================================================
-- 11. redirects
-- ============================================================
CREATE TABLE redirects (
  id          uuid          PRIMARY KEY DEFAULT gen_random_uuid(),
  from_path   varchar(255)  NOT NULL CHECK (from_path ~ '^/[^[:space:]]*$'),
  to_target   varchar(2048) NOT NULL CHECK (to_target ~ '^/' OR to_target ~* '^https://'),
  permanent   boolean       NOT NULL DEFAULT true,
  created_at  timestamptz   NOT NULL DEFAULT now(),
  CONSTRAINT ck_redirects_not_self CHECK (from_path <> to_target)
);
CREATE UNIQUE INDEX ux_redirects_from ON redirects (from_path);
-- Loop/chain detection and "must not shadow a live route" are enforced in the
-- application and in CI (a recursive CTE cannot safely express route shadowing).

-- ============================================================
-- 12. (reserved) contact submissions are NOT persisted. See BR-09 and Q2.
-- ============================================================

-- ============================================================
-- 13. guestbook_entries  (Profiles B and C, optional Phase 7)
-- ============================================================
CREATE TABLE guestbook_entries (
  id            uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
  display_name  varchar(60)  NOT NULL CHECK (char_length(btrim(display_name)) >= 2),
  message       varchar(280) NOT NULL CHECK (char_length(btrim(message)) >= 2),
  status        text         NOT NULL DEFAULT 'pending'
                CHECK (status IN ('pending', 'approved', 'rejected')),
  ip_hash       char(64),    -- salted SHA-256, used only for rate limiting
  created_at    timestamptz  NOT NULL DEFAULT now(),
  moderated_at  timestamptz,
  CONSTRAINT ck_guestbook_moderated CHECK (
    (status = 'pending' AND moderated_at IS NULL)
    OR (status <> 'pending' AND moderated_at IS NOT NULL))
);
CREATE INDEX ix_guestbook_public ON guestbook_entries (created_at DESC)
  WHERE status = 'approved';
CREATE INDEX ix_guestbook_queue ON guestbook_entries (created_at)
  WHERE status = 'pending';
CREATE INDEX ix_guestbook_rate_limit ON guestbook_entries (ip_hash, created_at DESC)
  WHERE ip_hash IS NOT NULL;

-- ============================================================
-- 14. page_view_counters  (Profiles B and C)
--     Full-relational variant shown (Profile C). See §3.4 for Profile B.
-- ============================================================
CREATE TABLE page_view_counters (
  project_id  uuid        PRIMARY KEY REFERENCES projects(id) ON DELETE CASCADE,
  views       bigint      NOT NULL DEFAULT 0 CHECK (views >= 0),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
```

### 3.4 Profile B (hybrid) variant for `page_view_counters`

In the hybrid profile `projects` is **not** in the database (content lives in Git), so no foreign key is possible. The table is keyed by slug instead, and integrity is checked by the application against the content repository:

```sql
CREATE TABLE page_view_counters (
  project_slug varchar(60) PRIMARY KEY
               CHECK (project_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  views        bigint      NOT NULL DEFAULT 0 CHECK (views >= 0),
  updated_at   timestamptz NOT NULL DEFAULT now()
);
```
A scheduled admin script removes counters whose slug no longer exists in the content set.

### 3.5 Foreign key behavior summary

| Child | Parent | ON DELETE | Reason |
|---|---|---|---|
| `social_links.profile_id` | `profile` | CASCADE | Links have no meaning without the profile |
| `technologies.category_id` | `technology_categories` | SET NULL | Removing a category should not delete a technology; it simply leaves the Skills list |
| `project_technologies.project_id` | `projects` | CASCADE | Join rows die with the project |
| `project_technologies.technology_id` | `technologies` | **RESTRICT** | Cannot delete a technology still used by a project |
| `project_links.project_id` | `projects` | CASCADE | Links die with the project |
| `experience_highlights.experience_id` | `experiences` | CASCADE | Highlights die with the experience |
| `page_view_counters.project_id` | `projects` | CASCADE | Counter is derived data |

### 3.6 Index rationale

| Index | Query it serves |
|---|---|
| `ux_projects_slug` | Detail page lookup; uniqueness guarantee |
| `ix_projects_public_listing` (partial) | Projects index sorted by newest, published only; stays small and fast |
| `ux_projects_featured_order` (partial unique) | Guarantees unique featured order and fast Home query |
| `ix_project_technologies_tech` | "Projects using technology X" |
| `ix_technologies_category` (partial) | About page skills grouped by category |
| `ux_technologies_name`, `ux_technology_categories_name` | Case-insensitive uniqueness ("Python" vs "python") |
| `ix_guestbook_public` (partial) | Public listing of approved entries |
| `ix_guestbook_queue` (partial) | Moderator's pending queue |
| `ix_guestbook_rate_limit` (partial) | Per-IP rate limiting window query |
| `ux_redirects_from` | Redirect resolution; prevents conflicting rules |

---

## 4. Business Rules, Invariants, and Edge-Case Handling

### 4.1 Business rules and invariants

"Enforced at" shows the strongest layer that guarantees the rule. **DB** = database constraint (Profiles B/C), **Schema** = Zod schema at build or request time, **CI** = automated pipeline check, **App** = application logic.

| ID | Rule / invariant | Enforced at |
|---|---|---|
| BR-01 | Only `published` projects appear on pages, in listings, and in the sitemap. Drafts and archived items are never listed. | App (single use case) + Schema |
| BR-02 | Project slugs are unique, lowercase, hyphenated, 3 to 60 characters. | DB (`ux_projects_slug`, CHECK) + Schema + CI |
| BR-03 | A published project's slug must not change without adding a redirect from the old path. | CI (diff check against previous release) + App |
| BR-04 | At most three projects may be featured; each featured project has a unique order of 1, 2, or 3. | DB (CHECK + partial unique index) + Schema |
| BR-05 | Only a `published` project may be featured. | DB (`ck_projects_feat_pub`) + Schema |
| BR-06 | A cover image requires meaningful alt text (at least 5 characters). | DB (`ck_projects_cover_alt`) + Schema + build |
| BR-07 | A project's period end cannot precede its start; a missing end means ongoing. | DB + Schema |
| BR-08 | A project's stack has 1 to 15 unique technologies; technology names are unique case-insensitively. | DB (position range, PK, `lower(name)` index) + Schema |
| BR-09 | Contact messages are emailed, **not stored**. A filled honeypot returns success and sends nothing. | App (use case) + test |
| BR-10 | All user-supplied values placed in email headers are stripped of control characters and newlines. | App (`sanitizeHeaderValue`) + test |
| BR-11 | All external links must be HTTPS. | DB CHECK + Schema |
| BR-12 | Redirects must not loop, chain, self-reference, or shadow a live route. | CI + App (self-reference also DB) |
| BR-13 | Replacing `resume.pdf` requires updating the résumé date; the date shown must never be older than the file. | CI (file-hash vs. date check) |
| BR-14 | The profile is a singleton. | DB (`id = 1` CHECK) + Schema |
| BR-15 | Guestbook entries start `pending`; only `approved` entries are public; `approved` and `rejected` are terminal. | DB (CHECK on `moderated_at`) + App (transition guard) |
| BR-16 | Guestbook text is rendered as plain text only (no HTML, no Markdown). | App (framework escaping; no raw HTML rendering) |
| BR-17 | View counters never decrease and are incremented atomically; crawlers and the owner are excluded. | DB (CHECK `views >= 0`) + App |
| BR-18 | A project that was ever published is archived, not hard-deleted, unless a redirect to a replacement exists. | CI + process |
| BR-19 | The build fails if any content file is invalid; invalid content can never be deployed. | CI + build |
| BR-20 | No secret, email address, or message body appears in logs or client bundles. | App (logger redaction) + CI (secret scan, bundle scan) |

### 4.2 Edge-case handling

| Situation | Handling |
|---|---|
| Zero published projects | Home and index show a friendly empty state with contact and résumé links; no broken grid |
| Fewer than 3 featured projects | Home shows the featured ones, then fills remaining slots with the newest published projects |
| More than 3 featured (content error) | Build fails with an error naming the offending files |
| Project with no links | Link section is omitted, not rendered empty |
| Project with no cover image | A designed text-only card; layout does not shift |
| Cover path points to a missing file | Build fails, naming file and field |
| Ongoing project (no end date) | Displayed as "Month Year to Present" |
| Slug renamed after publication | CI rejects the change unless a redirect is added |
| Request for a draft or unknown slug | 404 page with navigation back to projects |
| Request for an archived slug | Redirect if one exists; otherwise a "no longer listed" page |
| Résumé file missing | Build fails; the download link is never shown without a file |
| Résumé updated but date not | CI fails (BR-13) |
| Two technologies differing only by case | Rejected by the case-insensitive unique index |
| Very long MDX body | Renders normally; code blocks and tables scroll inside their own container; no horizontal page scroll |
| Contact: provider outage | 502, friendly message, direct-email fallback displayed, nothing lost silently |
| Contact: double click | Button disabled while pending; duplicates ignored client-side; server stays idempotent in effect since nothing is persisted |
| Contact: scripted flood | Platform rate limit returns 429 with `Retry-After`; Turnstile blocks most bots earlier |
| Contact: header injection attempt | Values sanitized (BR-10); newline-containing email is rejected as invalid |
| Contact: Unicode names, long names | Accepted within length bounds; counted in characters, not bytes |
| Contact: JavaScript disabled | Direct email link and social links remain visible |
| Guestbook: HTML or script in text | Stored as text, escaped on render; never interpreted (BR-16) |
| Guestbook: two moderation actions at once | The transition is a single `UPDATE ... WHERE status = 'pending'`; the second action affects zero rows and is reported as "already moderated" |
| Guestbook: flood from one source | Rate limit via `ip_hash` window query and platform firewall |
| Counter: crawler traffic | User-agent filtering; counters treated as approximate indicators, not analytics of record |
| Counter: slug no longer exists (Profile B) | Maintenance script removes orphan rows |
| Database unreachable (Profiles B/C) | **Static pages are unaffected.** Guestbook shows a "temporarily unavailable" message; counter increments fail silently and are not retried |
| Deploy occurs while a visitor is browsing | Releases are atomic; each request is served wholly by one release |
| Missing or invalid environment variable | App fails fast at startup with a readable message; never starts half-configured |
| Dates and time zones | Calendar facts are `date` (no zone); instants are UTC `timestamptz`; display formatting is a presentation concern |

---

## 5. Security and Data Consistency Constraints

### 5.1 ACID mapping

**Launch (Profile A): no relational data.** ACID properties are provided by the content pipeline and Git instead.

| Property | How it is met at launch |
|---|---|
| **Atomicity** | A commit is all-or-nothing; a release deploys all content or none of it (atomic swap) |
| **Consistency** | Schemas and cross-entity rules are validated at build; an inconsistent content set cannot produce a release |
| **Isolation** | Work happens on branches and preview deployments; visitors only ever see a complete release |
| **Durability** | Git history plus the hosting provider's stored releases; any release can be restored |

**Profiles B/C: PostgreSQL.**

| Property | Mechanism |
|---|---|
| **Atomicity** | Multi-statement operations run in one transaction (for example, create a project with its technologies and links; moderate an entry and set `moderated_at`). Single-statement operations (counter increment, moderation transition) are atomic by nature. |
| **Consistency** | Constraints from §3 (CHECK, UNIQUE, FK, partial unique indexes) make invalid states unrepresentable. Notably, the featured-project limit of three and the cover-alt rule hold even if application code has a bug. |
| **Isolation** | `READ COMMITTED` (the PostgreSQL default) is sufficient: no operation depends on reading a value and writing a decision based on it, because counters use `SET views = views + 1` and moderation uses `WHERE status = 'pending'`. `SERIALIZABLE` is deliberately **not** used; it would add retry complexity without protecting any actual invariant here. |
| **Durability** | Managed PostgreSQL with automated backups and point-in-time recovery; backup restore tested once before launch (see Q13). |

**Transaction boundaries (Profile C):** one transaction per use case, opened in the infrastructure layer, never spanning an external call (email, HTTP). Failed transactions roll back entirely and surface as typed errors.

### 5.2 Principle of Least Privilege (PoLP) mapping

| Actor / component | Allowed | Explicitly denied |
|---|---|---|
| Anonymous visitor | Read public pages; submit contact form (within rate limits) | Any write other than the contact form (and guestbook post in Profiles B/C); any access to drafts |
| Owner | Commit content; manage hosting and secrets; moderate entries (admin script) | n/a (owner is trusted) but production secrets are never stored in Git |
| Runtime application | Read bundled content; call mail and bot-check APIs; Profiles B/C: as `app_rw` | Write to disk; run DDL; read secrets it does not need |
| `app_rw` database role | `SELECT, INSERT` on `guestbook_entries`; `SELECT, INSERT, UPDATE` on `page_view_counters`; Profile C also `SELECT` on content tables | `DELETE`, DDL, superuser, access to any other schema |
| `moderator` database role (admin script only) | `SELECT, UPDATE (status, moderated_at)` on `guestbook_entries` | Insert, delete, DDL, any other table |
| `migrator` database role (CI only) | DDL for migrations | Present only in the migration job; never in the runtime environment |
| Email API key | Send mail from the verified domain | Read mailbox, manage domains, manage keys |
| Bot-check secret | Verify tokens | Anything else |
| CI deploy token | Deploy this project | Access other projects or accounts |
| Dependency update bot | Open pull requests | Merge, read production secrets |

### 5.3 Data classification and handling

| Data | Classification | Handling |
|---|---|---|
| Project and profile content | Public | Versioned in Git; served openly |
| Public contact email | Public by design | Shown on site; expect harvesting; form and direct email both offered |
| Contact message (name, email, body) | **Personal, transient** | In memory only during the request; forwarded to inbox; **not logged, not stored** |
| `ip_hash` (Profiles B/C) | Pseudonymous personal data | Salted hash only; used for rate limiting; periodic purge of old rows (see Q7) |
| Guestbook name and text | Public once approved; personal while pending | Plain-text rendering; moderation before display |
| Secrets and keys | **Secret** | Only in the host's secret store; never in Git, logs, client bundle, or error messages |

### 5.4 Secure-by-default configuration

- HTTPS only; HSTS enabled; HTTP redirects to HTTPS.
- Response headers: strict `Content-Security-Policy` (no unsafe inline scripts; third-party sources limited to bot check and analytics), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, restrictive `Permissions-Policy`, and `frame-ancestors 'none'`.
- Server-side validation on every input; client-side validation is a convenience only.
- Request body limit (8 KB) and `application/json` requirement on the API.
- No raw HTML rendering of user input anywhere.
- External links use `rel="noopener noreferrer"`.
- Database connections use TLS; parameterized queries only; no string-built SQL.
- Error responses are generic; details go to server logs with redaction.
- Dependency audit, secret scan, and bundle scan run on every pull request.
- Preview environments use test keys, never production secrets.

### 5.5 Consistency constraints across the system

| Constraint | Mechanism |
|---|---|
| One source of truth per fact | Content only in files (A/B) or tables (C), never both; client never holds a copy of content |
| Schema and type cannot drift | Types derived from Zod via `z.infer`; SQL schema mirrored by a CI test that compares column bounds with Zod bounds |
| Public view equals published content | Single `selectPublished` use case feeds pages, sitemap, and static params |
| Release integrity | Build once, promote the same artifact; configuration injected at release |
| Migration safety (B/C) | Versioned SQL migrations, forward-only with tested rollbacks; applied by `migrator` in CI, never at app startup |
| No half-configured runtime | Environment validated at startup |

---

## 6. Business and Domain Questions (answered and open)

"Default" is what the documents currently assume if you do not answer. "Blocks" is the earliest phase that cannot be finished without an answer.

| ID | Question | Why it matters | Current default | Blocks | Status |
|---|---|---|---|---|---|
| Q1 | Do you want a database at all, or stay in Profile A? | Determines whether §3 is built or only documented | Profile A (no database) | Phase 7 | **Answered:** no database |
| Q2 | Should contact messages be stored (for example, to track conversations), or only emailed? | Changes data classification, retention duties, and adds a table | Emailed only, not stored | Phase 3 | **Answered:** emailed only |
| Q3 | Will any project be under NDA or in a private repository? | Needs access gating (which we excluded) or a redacted case-study format | None; all public | Phase 2 | **Answered:** none |
| Q4 | Do you need different résumé versions per role (for example, frontend vs. backend)? | Adds multiple files, dates, and URLs; affects BR-13 | One résumé | Phase 2 | **Applied:** one résumé |
| Q5 | Which exact projects launch, and does each have a live demo and public repository? | Drives content, link rules, and minimum viable content | Two to four projects, links optional | Phase 5 | **Answered:** one project at launch (Grade Checker) |
| Q6 | Should a guestbook exist at all, and who moderates it? | A public write surface carries ongoing moderation work and abuse risk | No guestbook | Phase 7 | **Answered by omission:** no guestbook |
| Q7 | What retention period applies to `ip_hash` rows and analytics data? | Privacy hygiene; determines the purge script | 30 days for `ip_hash`; analytics per provider default | Phase 7 | Not applicable while there is no database or analytics |
| Q8 | Which privacy and consumer-protection rules apply to you and your expected visitors (cookie rules, data-protection law)? | Decides whether a privacy notice is needed and what it says; this document is not legal advice | Cookieless analytics; no stored contact data; short privacy note | Phase 4 | **Partly done:** a short privacy page exists; the owner should review its wording |
| Q9 | May a moderation decision be reversed, and should decisions be audited? | Affects whether terminal states are truly terminal and whether an audit table is needed | Terminal; no audit table | Phase 7 | Not applicable (no guestbook) |
| Q10 | Do you need a headshot or personal photo, and is there a brand identity (logo, colors, fonts)? | Overrides default design tokens; images need alt text and performance handling | No photo; default tokens | Phase 0 (tokens) | **Default applied:** no photo, default tokens; revisit with brand choices |
| Q11 | What is the target response time for contact messages, and should visitors be told? | Sets expectations on the form and success message | No promise stated | Phase 3 | Open: no response-time promise is shown |
| Q12 | Domain name, registrar, and verified email-sending domain? | Required for production HTTPS and deliverability | Not yet chosen | Phase 5 | **Interim:** free `vercel.app` address; custom domain not bought |
| Q13 | If a database is added: acceptable data-loss window (RPO) and recovery time (RTO)? | Sets backup frequency and tests | Provider default daily backups; PITR if free | Phase 7 | Not applicable (no database) |
| Q14 | Will testimonials, recommendations, or certifications be added later? | Would introduce new entities and moderation or verification rules | Out of scope | Post-launch | Out of scope |
| Q15 | Should the site support a second language (for example, for applications abroad)? | Affects routing, content model (translation per field), and SEO | English only | Post-launch | Out of scope |
| Q16 | Is analytics wanted at all, and which product? | Impacts CSP allow-list and privacy note | Cookieless analytics | Phase 4 | **Decided:** no analytics yet |
| Q17 | What is the policy for old projects: archive, hide, or delete? | Drives BR-18 and redirect upkeep | Archive; keep URL working | Phase 6 | **Default applied:** archive and keep the URL working |
| Q18 | Who besides you (a mentor, a friend) may be given edit access to the repository, and with what permissions? | PoLP for the repo itself | Owner only | Phase 6 | **Default applied:** owner only |

**Still worth deciding next:** Q12 (custom domain), Q16 (analytics), Q11 (response-time wording), and Q8 (review the privacy page).
