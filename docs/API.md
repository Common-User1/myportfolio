# API.md

**Project:** Personal Portfolio (internship and job applications)
**Status:** v1.1, reviewed 1 Dec 2026. The contact route and the health route are built and tested; the guestbook and view-counter routes, the database variables, and analytics are **deferred, not built**. Each table below says which. Decisions are logged in [`DECISIONS_AND_CORRECTIONS.md`](DECISIONS_AND_CORRECTIONS.md), which wins on any conflict.
**Companion documents:** [`REQUIREMENTS.md`](REQUIREMENTS.md), `TECHNICAL_PLAN.md`, `SYSTEM_DESIGN.md`, `SCREEN_FLOWS.md`, `design_guidelines.md`
**Audience:** the owner and any future maintainer. This is the reference for every runtime interface the application exposes and every configuration value it reads.

---

## 0. Summary and Refinements to Earlier Documents

### 0.1 What the API surface actually is

The site is statically generated, so the runtime API is deliberately tiny:

| Kind | Count at launch | Notes |
|---|---|---|
| Mutating HTTP routes (POST/PATCH/DELETE) | **1** (`POST /api/contact`) | No PATCH or DELETE routes exist, by design |
| Read-only runtime routes | **1** (`GET /api/health`) | Liveness only |
| Generated or static GET routes | pages, `sitemap.xml`, `robots.txt`, `opengraph-image`, `twitter-image`, icons, `resume.pdf` | Listed for completeness |
| Optional (Phase 7, only with `FEATURE_DB=true`) | 2 POST routes | Guestbook and view counter |
| Administrative mutations | **0 HTTP routes** | Moderation and maintenance run as scripts, not HTTP endpoints (least privilege) |

### 0.2 Refinements this document makes to earlier documents

Writing the precise contract exposed several improvements. Where this document differs from an earlier one, **this document wins** and the earlier one should be updated.

| # | Earlier statement | Refinement | Reason |
|---|---|---|---|
| R1 | `TECHNICAL_PLAN.md` §5.2 ordered the contact steps as honeypot, bot verification, validation, send | New order: parse, honeypot, **validate**, **then** verify bot token, send | Bot-check tokens are **single use**. Verifying before validating would burn the token on a 422, forcing the visitor to solve the check again. Validation is free and local, so it goes first. |
| R2 | Wrong content type returned 400 | Wrong content type returns **415**; cross-origin requests return **403** | More precise, and lets the UI and logs distinguish causes |
| R3 | Bot-check failure used the generic `BAD_REQUEST` code | Distinct codes `BOT_CHECK_FAILED` (400) and `VERIFICATION_UNAVAILABLE` (503) | The UI must reset the widget in these cases but not in others |
| R4 | A "lightweight route" for container health | Defined as `GET /api/health` | Needed by the container `HEALTHCHECK` |
| R5 | Twelve-Factor config listed 7 variables | Adds `NODE_ENV`, `PORT`, `LOG_LEVEL`, `MAILER_DRIVER`, `SPAM_VERIFIER`, `FEATURE_DB` | Adapter selection and feature gating must come from config, not code edits |
| R6 | "Build once, promote the same artifact" | Qualified: `NEXT_PUBLIC_*` values are inlined at build time (see KI-1) | A real limitation of the framework |
| R7 | Duplicate sends not addressed | Optional `Idempotency-Key` header (see §3.1) | A lost response followed by a retry could email you twice |

`SCREEN_FLOWS.md` flow F3 maps unchanged: 503 behaves like 502 for the visitor, plus a bot-check widget reset.

---

## 1. Environment Variable Reference

### 1.1 Conventions

- Configuration comes **only** from environment variables (Twelve-Factor III). Nothing environment-specific is committed.
- One typed, Zod-validated module: `src/server/config/env.server.ts` (server-only, may hold secrets). The one public variable (`NEXT_PUBLIC_TURNSTILE_SITE_KEY`) is read directly where it is used; a separate public module was not needed.
- The server module is validated at **process start** through `src/instrumentation.ts`; a missing or inconsistent value stops the process with a readable message naming the variable. The app never starts half-configured.
- `.env.example` is committed with placeholders only. `.env.local` is git-ignored. Production and preview secrets live only in the hosting provider's secret store.
- **Scope meanings:** *build* is read while building, *server* only by server code at runtime, *public* is inlined into the browser bundle (never put a secret here).

### 1.2 Variables

| Variable | Scope | Secret | Required | Default | Validation | Read by | Status |
|---|---|---|---|---|---|---|---|
| `NODE_ENV` | server | no | set by the framework | `development` locally | Framework setting (`production` for any production build); **not** used for safety rules | framework | Framework setting |
| `APP_ENV` | server | no | no | `local` | One of `local`, `ci`, `staging`, `production`. **Drives the safety rules:** staging and production require real adapters and `https` | `src/server/config/env.server.ts`, `next.config.ts`, `src/lib/seo.ts` | **Done** |
| `PORT` | server | no | no | `3000` | Integer 1 to 65535 | The host or `next start -p` (Twelve-Factor VII) | Host setting |
| `SITE_URL` | build + server | no | always | none | Absolute URL; **no trailing slash**; `https` required when `APP_ENV` is `staging` or `production` | `next.config.ts`, `src/app/sitemap.ts`, `src/app/robots.ts`, `src/lib/seo.ts`, origin check | **Done** |
| `LOG_LEVEL` | server | no | no | `info` | One of `debug`, `info`, `warn`, `error` | `src/server/infrastructure/logging/stdout-logger.ts` | **Done** |
| `MAILER_DRIVER` | server | no | no | `console` (dev), **must be** `resend` in staging and production | `resend` or `console` | `src/server/container.ts` | **Done** |
| `SPAM_VERIFIER` | server | no | no | `noop` (dev), **must be** `turnstile` in staging and production | `turnstile` or `noop` | `src/server/container.ts` | **Done** |
| `CONTACT_TO_EMAIL` | server | no (personal data) | when `MAILER_DRIVER=resend` | none | Valid email, at most 254 chars | `resend-mailer.ts` | **Done** |
| `CONTACT_FROM_EMAIL` | server | no | when `MAILER_DRIVER=resend` | none | Valid email on a **verified sending domain** (cannot be checked at startup; see KI-6) | `resend-mailer.ts` | **Done** |
| `RELEASE_SHA` | build + server | no | no | unset (`X-Release` shows `dev`) | Non-empty string | `src/app/api/health/route.ts` | Optional; not set on Vercel yet |
| `RESEND_API_KEY` | server | **yes** | when `MAILER_DRIVER=resend` | none | Non-empty; created as a **send-only** key | `resend-mailer.ts` | **Done** |
| `TURNSTILE_SECRET_KEY` | server | **yes** | when `SPAM_VERIFIER=turnstile` | none | Non-empty | `turnstile-verifier.ts` | **Done** |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | public | no | when `SPAM_VERIFIER=turnstile` | none | Non-empty | `src/components/forms/bot-check.tsx` | **Done** |
| `NEXT_PUBLIC_ANALYTICS_DOMAIN` | public | no | no | unset (analytics off) | Hostname without scheme | Analytics script loader in `src/app/layout.tsx` | Not built (no analytics) |
| `FEATURE_DB` | server | no | no | `false` | Boolean | `container.ts` (registers optional routes and adapters) | Deferred |
| `DATABASE_URL` | server | **yes** | when `FEATURE_DB=true` | none | Connection string for the **`app_rw`** role; TLS required | Database adapters (Phase 7) | Deferred |
| `IP_HASH_SALT` | server | **yes** | when `FEATURE_DB=true` | none | At least 32 random characters | Guestbook adapter (Phase 7) | Deferred |

### 1.3 Cross-variable rules (enforced at startup)

| Rule | Failure message (summary) |
|---|---|
| `APP_ENV` of `staging` or `production` requires `MAILER_DRIVER=resend` | "Console mailer is not allowed in staging or production" |
| `APP_ENV` of `staging` or `production` requires `SPAM_VERIFIER=turnstile` | "No-op bot check is not allowed in staging or production" |
| `MAILER_DRIVER=resend` requires `RESEND_API_KEY`, `CONTACT_TO_EMAIL`, `CONTACT_FROM_EMAIL` | Names the missing variable |
| `SPAM_VERIFIER=turnstile` requires `TURNSTILE_SECRET_KEY` and `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Names the missing variable |
| *(deferred)* `FEATURE_DB=true` requires `DATABASE_URL` and `IP_HASH_SALT` | Names the missing variable |
| *(deferred)* `FEATURE_DB=true` requires a TLS-enabled `DATABASE_URL` | "Database connection must use TLS" |
| `SITE_URL` must be `https` in staging and production, and never have a trailing slash | States the offending value type, never echoes secrets |
| No secret-scoped variable may start with `NEXT_PUBLIC_` | Enforced by convention and review; a client-bundle scan is not yet automated |

### 1.4 Values per environment

| Variable | Local | Preview (per pull request) | Production |
|---|---|---|---|
| `APP_ENV` | `local` | `staging` | `production` |
| `SITE_URL` | `http://localhost:3000` | An `https` URL (the production URL is fine; previews are also allowed by the request host) | `https://michaeljohnfelices.vercel.app` until a custom domain exists |
| `MAILER_DRIVER` | `console` | `resend` (required by the staging rules) | `resend` |
| `SPAM_VERIFIER` | `noop` | `turnstile` with **test keys** | `turnstile` with real keys |
| `RESEND_API_KEY` | not set | the same send-only key (previews send real email to the owner) | Real send-only key |
| `TURNSTILE_SECRET_KEY` / site key | not set | Cloudflare's published test keys (verify current values in Cloudflare's documentation): an always-pass pair for happy-path E2E tests, plus its documented always-fail pair for failure tests | Real keys |
| `FEATURE_DB` | *(deferred; not read)* | | |

Note: Vercel Preview deployments set `APP_ENV=staging`, so they must use real adapters (the staging rules in §1.3). Previews therefore use the real Resend key, which delivers only to the owner's inbox, and Cloudflare's always-pass test keys for the bot check.

### 1.5 `.env.example` (committed)

```
# --- Core ---
# APP_ENV drives safety rules: staging and production REQUIRE real adapters and https.
#   local | ci | staging | production
APP_ENV=local
# Canonical site URL, no trailing slash. Target (once the domain is bought and verified):
#   https://michaeljohnfelices.com
SITE_URL=http://localhost:3000
LOG_LEVEL=info
# Set by CI/hosting at build time (optional): short commit SHA, returned as X-Release.
# RELEASE_SHA=

# --- Adapter selection (staging and production must use resend + turnstile) ---
MAILER_DRIVER=console
SPAM_VERIFIER=noop

# --- Contact delivery (required when MAILER_DRIVER=resend) ---
# CONTACT_TO_EMAIL=you@example.com
# CONTACT_FROM_EMAIL=portfolio@your-verified-domain.example
# RESEND_API_KEY=replace-with-send-only-key

# --- Bot check (required when SPAM_VERIFIER=turnstile) ---
# TURNSTILE_SECRET_KEY=replace-me
# NEXT_PUBLIC_TURNSTILE_SITE_KEY=replace-me
```

### 1.6 Secret handling rules

- Secrets exist only in the host's secret store and local untracked files; never in Git, logs, error messages, client bundles, screenshots, or this document.
- Secret-scoped values are read only in `src/server/**` files that import `server-only`.
- Rotation: see maintenance rule M-8.
- A secret scanner runs on every pull request and on the built client bundle.

---

## 2. Cross-Cutting API Conventions

| Topic | Convention |
|---|---|
| Base path | `/api`; all runtime routes live under it |
| Format | JSON in and out, UTF-8; `Content-Type: application/json` required on requests with a body |
| Consumers | Same-origin browser code only. No CORS headers are sent; cross-origin requests are rejected (403) |
| Versioning | None at launch (single internal consumer). If an external consumer is ever added, introduce `/api/v1` and keep old behavior frozen |
| Success envelope | `{ "ok": true }` plus route-specific fields |
| Error envelope | `{ "ok": false, "code": "<CODE>", "message": "<safe human text>", "errors": { "<field>": "<text>" } }`; `errors` only for `VALIDATION` |
| Caching | Every API response sends `Cache-Control: no-store` |
| Request correlation | The handler assigns a request ID (or accepts a well-formed `X-Request-Id`), logs it, and returns it in the `X-Request-Id` header |
| Methods | Anything other than the documented method returns **405** with an `Allow` header |
| Body size | Hard cap enforced while reading the stream (not by trusting `Content-Length`); contact cap **8 KB** |
| Timeouts | Bot verification 3 s; mail send 5 s; overall handler budget 10 s |
| Rate limiting | Applied at the platform firewall, **not in application memory** (serverless instances do not share memory); see KI-3 |
| Logging | Structured JSON to stdout: request ID, route, outcome code, status, latency. **Never** names, emails, message bodies, tokens, or IP addresses in the clear |
| Sensitive responses | Error messages never reveal provider names, stack traces, or internal state |

### 2.1 Error code catalog (additive only; codes are never repurposed)

| HTTP | Code | Meaning | Visitor sees |
|---|---|---|---|
| 200 | n/a (`ok: true`) | Accepted (also returned for honeypot hits) | Confirmation |
| 400 | `BAD_REQUEST` | Malformed JSON, body not an object, or unknown fields | Generic "Something went wrong" with retry |
| 400 | `BOT_CHECK_FAILED` | Token missing, invalid, expired, or already used | "We could not verify the form. Please try again." (widget reset) |
| 403 | `FORBIDDEN_ORIGIN` | `Origin` present and not the site's origin | Generic error |
| 405 | `METHOD_NOT_ALLOWED` | Wrong HTTP method | n/a (not reachable from the UI) |
| 413 | `TOO_LARGE` | Body over the cap | "Your message is too long" |
| 415 | `UNSUPPORTED_MEDIA_TYPE` | Content type not `application/json` | Generic error |
| 422 | `VALIDATION` | One or more fields invalid; `errors` mapped by field | Error summary and inline errors |
| 429 | `RATE_LIMITED` | Platform limit exceeded; `Retry-After` header | "Too many attempts. Please try again shortly." |
| 500 | `INTERNAL` | Unexpected failure | Generic error with direct-email fallback |
| 502 | `DELIVERY_FAILED` | Mail provider failed or timed out | Failure panel with direct-email fallback (widget reset) |
| 503 | `VERIFICATION_UNAVAILABLE` | Bot-check service unreachable or timed out | Failure panel with direct-email fallback (widget reset) |
| 503 | `FEATURE_UNAVAILABLE` | Optional dependency (database) down | "Temporarily unavailable" |

---

## 3. Endpoints by Module

Source paths are relative to the repository root and follow `TECHNICAL_PLAN.md` §1.2. Files marked **(new)** extend that structure.

### 3.1 Module M2: Contact (mutating)

| Method | Path | Description | Source files |
|---|---|---|---|
| **POST** | `/api/contact` | Validate a contact message, verify the bot check, and email it to the owner. Nothing is stored. | **Route adapter:** `src/app/api/contact/route.ts` · **HTTP helpers (new):** `src/app/api/_lib/read-json-body.ts`, `check-origin.ts`, `respond.ts`, `request-id.ts` · **Use case:** `src/server/application/use-cases/submit-contact.ts` · **Schema and rules:** `src/domain/contact/contact.schema.ts` · **Ports:** `src/server/application/ports/mailer.ts`, `spam-verifier.ts`, `logger.ts` · **Adapters:** `src/server/infrastructure/mail/resend-mailer.ts`, `console-mailer.ts`; `src/server/infrastructure/spam/turnstile-verifier.ts`, `noop-verifier.ts` · **Wiring:** `src/server/container.ts` · **Client:** `src/components/forms/contact-form.tsx`, `use-contact-form.ts`, `bot-check.tsx`, `error-summary.tsx` |

#### Request

| Part | Specification |
|---|---|
| Headers | `Content-Type: application/json` (required). `Idempotency-Key: <uuid>` (optional, recommended; one per form attempt, regenerated after a success) |
| Body | JSON object, strict (unknown fields rejected with `BAD_REQUEST`) |

| Field | Type | Required | Constraints |
|---|---|---|---|
| `name` | string | yes | 2 to 80 characters after trim; control characters and newlines stripped |
| `email` | string | yes | Valid email; at most 254 characters; must not contain newlines |
| `message` | string | yes | 10 to 2000 characters after trim |
| `turnstileToken` | string | yes | Non-empty; at most 2048 characters |
| `website` | string | honeypot | Must be empty or absent. If non-empty the request is treated as a bot (see below) |

```http
POST /api/contact HTTP/1.1
Content-Type: application/json
Idempotency-Key: 6f1d2c1e-0f8a-4b7e-9d52-3c1a2b4e5f60

{
  "name": "Alex Recruiter",
  "email": "alex@example.com",
  "message": "Hi, we would like to talk about an internship opening.",
  "turnstileToken": "<token-from-widget>",
  "website": ""
}
```

#### Processing order (normative; refines `TECHNICAL_PLAN.md` §5.2)

| # | Step | On failure |
|---|---|---|
| 1 | Method check | 405 |
| 2 | Origin check (`Origin` present and different from both the `SITE_URL` origin and the request host, so preview URLs work) | 403 `FORBIDDEN_ORIGIN` |
| 3 | Content type check | 415 |
| 4 | Read body with the 8 KB cap | 413 |
| 5 | Parse JSON; must be an object with known fields only | 400 `BAD_REQUEST` |
| 6 | **Honeypot:** if `website` is non-empty, return 200 success, send nothing, log `honeypot` | n/a |
| 7 | **Validate** against `ContactInputSchema`, sanitize header-bound values | 422 `VALIDATION` (token **not** consumed) |
| 8 | **Verify bot token** with the verifier (3 s timeout) | 400 `BOT_CHECK_FAILED` or 503 `VERIFICATION_UNAVAILABLE` (token treated as consumed) |
| 9 | **Send email** through the mailer (5 s timeout), passing the idempotency key | 502 `DELIVERY_FAILED` |
| 10 | Log outcome (no personal data) and return 200 | n/a |

The platform rate limit (429) is applied **before** the handler runs, so a 429 does not consume the bot token.

#### Responses

| Status | Body | Token consumed? | Client action |
|---|---|---|---|
| 200 | `{ "ok": true }` | yes | Show confirmation; reset widget on "Send another" |
| 400 `BAD_REQUEST` | error envelope | no | Generic error; keep values |
| 400 `BOT_CHECK_FAILED` | error envelope | yes | **Reset widget**; keep values |
| 403 / 415 | error envelope | no | Generic error |
| 413 | error envelope | no | Message-too-long text |
| 422 | `{ "ok": false, "code": "VALIDATION", "errors": { "email": "Enter an email address like name@example.com" } }` | no | Error summary and inline errors; widget may be reused |
| 429 | error envelope + `Retry-After` | no | Wait message; widget may be reused |
| 502 / 503 | error envelope | yes | **Reset widget**; show direct-email fallback; keep values |
| 500 | error envelope | unknown | **Reset widget**; show direct-email fallback |

#### Outbound email (produced by the mailer)

| Part | Value |
|---|---|
| From | `CONTACT_FROM_EMAIL` (fixed; never the visitor's address, to protect deliverability) |
| To | `CONTACT_TO_EMAIL` |
| Reply-To | The visitor's sanitized email |
| Subject | `Portfolio contact: <name truncated to 60 characters>` (sanitized) |
| Body | **Plain text only** (no HTML), containing name, email, and message |

#### External calls made by this route

| Call | Purpose | Notes |
|---|---|---|
| Bot-check verification endpoint (Cloudflare Turnstile `siteverify`) | Verify the visitor token | Sends the secret, the token, and optionally the visitor IP; 3 s timeout; **fails closed** |
| Mail provider send API (Resend) | Deliver the message | Send-only key; 5 s timeout; idempotency key forwarded if the provider supports it (confirm in the provider's documentation before relying on it) |

The browser separately loads the bot-check widget script and iframe from the provider; the Content Security Policy must allow exactly those sources (see KI-8).

### 3.2 Module M3: System, health, and SEO (read-only)

| Method | Path | Description | Source files |
|---|---|---|---|
| GET, HEAD | `/api/health` | Liveness check for the container health check and uptime monitors. Returns `200 { "status": "ok" }`. Performs **no** dependency calls (so a mail or bot-check outage cannot mark the app unhealthy and trigger restarts). `no-store`. | `src/app/api/health/route.ts` **(new)** (must be `force-dynamic`) |
| GET | `/sitemap.xml` | Lists published project pages and static pages | `src/app/sitemap.ts`; `src/server/application/use-cases/content-queries.ts` |
| GET | `/robots.txt` | Crawl rules and sitemap location | `src/app/robots.ts` |
| GET | `/manifest.webmanifest` | App metadata. **Not built.** | n/a |
| GET | `/opengraph-image`, `/twitter-image` | Generated share image (1200×630) with the name, headline, and host, read from the profile. Project pages use their cover image instead. | `src/app/opengraph-image.tsx`, `src/app/twitter-image.tsx`, `src/lib/og-image.tsx` |
| GET | `/icon.svg`, `/favicon.ico`, `/apple-icon.png` | Favicon set | `src/app/icon.svg`, `src/app/favicon.ico`, `src/app/apple-icon.png` |

### 3.3 Module M1: Content pages (read-only, statically generated)

| Method | Path | Description | Source files |
|---|---|---|---|
| GET | `/` | Home | `src/app/page.tsx`; `content-queries.ts` |
| GET | `/projects` | Projects index (published only, newest first) | `src/app/projects/page.tsx`; `content-queries.ts` |
| GET | `/projects/[slug]` | Project detail; archived slugs show the notice or redirect; draft and unknown slugs return 404 | `src/app/projects/[slug]/page.tsx`; `src/server/application/use-cases/content-queries.ts`; `src/server/infrastructure/content/fs-content-repository.ts` |
| GET | `/about` | About, skills, experience, education | `src/app/about/page.tsx`; `content-queries.ts` |
| GET | `/contact` | Contact page hosting the form | `src/app/contact/page.tsx`; `src/components/forms/contact-form.tsx` |
| GET | `/privacy` | Privacy note | `src/app/privacy/page.tsx` |
| GET | any unmatched path | 404 screen | `src/app/not-found.tsx` |
| n/a | configured old paths | 308 redirects generated from `content/data/redirects.yaml` | `next.config.ts`; `src/domain/project/project.rules.ts` (loop and shadow checks) |

### 3.4 Module M4: Static assets

| Method | Path | Description | Source files |
|---|---|---|---|
| GET | `/resume.pdf` | Résumé at a stable URL; the visible date comes from the profile | `public/resume.pdf`; `content/data/profile.yaml` (`resume.updatedAt`); CI check BR-13 |
| GET | `/og/*` | **Not built**; the share image is generated (see above) | n/a |
| GET | hashed build assets | JS, CSS, fonts, images; immutable caching | build output |

### 3.5 Module M5: Guestbook (optional, Phase 7, requires `FEATURE_DB=true`) (deferred, not built)

When `FEATURE_DB=false` this route is not registered and returns 404.

| Method | Path | Description | Source files |
|---|---|---|---|
| **POST** | `/api/guestbook` | Submit a public note; stored as `pending` until the owner approves it | `src/app/api/guestbook/route.ts` **(new)** · `src/server/application/use-cases/submit-guestbook-entry.ts` **(new)** · port `guestbook-repository.ts` **(new)** · adapter `src/server/infrastructure/db/pg-guestbook-repository.ts` **(new)** · schema `src/domain/guestbook/guestbook.schema.ts` **(new)** |
| GET | (page) `/guestbook` | Lists **approved** entries (server-rendered, revalidated) | `src/app/guestbook/page.tsx` **(new)** |

Request body: `displayName` (2 to 60), `message` (2 to 280, plain text), `turnstileToken`, `website` (honeypot). Success: `201 { "ok": true, "status": "pending" }`. Same error catalog and processing order as §3.1 (validate before verifying the token).

### 3.6 Module M6: View counters (optional, Phase 7, requires `FEATURE_DB=true`) (deferred, not built)

| Method | Path | Description | Source files |
|---|---|---|---|
| **POST** | `/api/views` | Record one view of a published project (best-effort, approximate) | `src/app/api/views/route.ts` **(new)** · `src/server/application/use-cases/record-view.ts` **(new)** · port `view-counter-repository.ts` **(new)** · adapter `src/server/infrastructure/db/pg-view-counter-repository.ts` **(new)** |

Request body: `{ "slug": "<project-slug>" }`. Response: `204` with no body. The slug must exist among **published** projects (checked against the content repository); otherwise `404`, so attackers cannot create arbitrary rows.

### 3.7 Non-HTTP mutators (listed so nothing mutates silently)

| Mutator | Trigger | What it changes | Source file | Privilege |
|---|---|---|---|---|
| Content validation | CI and local | Nothing (read-only check) | `scripts/validate-content.mts` | none |
| Link checker | Scheduled | Nothing (reports). **Not built.** | `scripts/check-links.ts` (planned) | none |
| Guestbook moderation (Phase 7) | Owner runs manually | `guestbook_entries.status` and `moderated_at` for pending rows | `scripts/moderate-guestbook.ts` **(new)** | `moderator` role: `SELECT`, and `UPDATE (status, moderated_at)` only |
| Orphan counter cleanup (Phase 7, hybrid) | Owner or schedule | Deletes counters whose slug no longer exists | `scripts/prune-view-counters.ts` **(new)** | A dedicated maintenance role (the runtime role cannot `DELETE`) |
| Migrations (Phase 7) | CI only | Schema | `migrations/*.sql` **(new)** | `migrator` role, never present at runtime |

---

## 4. Mutating Side Effects Checklist

**Rule:** no POST, PATCH, or DELETE route may merge until its checklist below is complete in the pull request. The template is §4.1; completed checklists for each existing route follow. **There are no PATCH or DELETE routes**; adding one requires a design review first (rule M-4).

### 4.1 Template (copy into the PR for any new mutating route)

- [ ] **Purpose and actor:** who can call it, and why this must be an HTTP route rather than a script
- [ ] **Authorization:** how it is limited (rate limit, bot check, origin check, role). No unauthenticated route may change shared data without a bot check
- [ ] **Input handling:** content type enforced, body-size cap enforced while streaming, strict schema, unknown fields rejected
- [ ] **Validation before spend:** all free local validation runs **before** any external call, database write, or single-use token consumption
- [ ] **Side effects enumerated:** every external call, database write, email, file write, cache invalidation, and event emitted is listed below
- [ ] **Transaction boundary:** database writes are atomic; no transaction spans an external call
- [ ] **Partial failure semantics:** for each step, what state exists if the next step fails; the client can tell what happened
- [ ] **Idempotency:** safe to retry? If not, what protects against duplicates
- [ ] **Concurrency:** behavior under simultaneous calls (atomic statement or guarded `WHERE`)
- [ ] **Least privilege:** the credential used can do only what this route needs
- [ ] **Response hygiene:** `no-store`; no internal details; correct status codes from the catalog
- [ ] **Logging:** request ID and outcome only; no personal data, tokens, or secrets
- [ ] **Cache and revalidation:** whether static pages are affected (and if so, how they are refreshed)
- [ ] **Tests:** unit tests for each failure step, integration test for the route, E2E for the user journey
- [ ] **Docs:** this file, `.env.example`, and the screen flow updated

### 4.2 `POST /api/contact`

| Check | Status and detail |
|---|---|
| Purpose and actor | Anonymous visitor sends one message to the owner |
| Authorization | Public by design; protected by origin check, honeypot, bot check, platform rate limit |
| Input handling | JSON only (415 otherwise); 8 KB stream cap; strict schema; unknown fields rejected |
| Validation before spend | Yes: schema validation (step 7) precedes bot verification (step 8) and sending (step 9) |
| **Side effects** | (1) One outbound request to the bot-check provider. (2) **One outbound email** to the owner. (3) One structured log line (no personal data). **No** database write, no file write, no cache invalidation, no stored copy of the message. |
| Transaction boundary | None (no database) |
| Partial failure | Bot check fails → nothing sent. Email provider fails → 502, nothing delivered, visitor keeps their text and sees the email fallback. Provider accepts the email but the response is lost → the visitor sees an error although the email was sent (see KI-2); idempotency key limits duplicates on retry. |
| Idempotency | Not inherently idempotent; mitigated by the client submit guard (`aria-disabled` while pending) and the optional `Idempotency-Key` forwarded to the provider |
| Concurrency | Independent requests; no shared state; each valid request sends one email |
| Least privilege | Send-only mail key limited to the verified domain; bot-check secret can only verify; no database access |
| Response hygiene | `no-store`; safe error messages; provider details never returned |
| Logging | Request ID, outcome code, latency only; message, name, email, token, and IP never logged |
| Cache and revalidation | None; page content is unaffected |
| Tests required | Unit: honeypot, each validation rule, sanitization of header values, each failure path, "mail never sent on failure paths". Integration: every status in §2.1 the route can emit, `no-store`, 413, 415, 403, 405. Contract: mailer and verifier adapters share one suite. E2E: success, 422, 429, 502 |
| Docs | This file §3.1; `SCREEN_FLOWS.md` F3 |

### 4.3 `POST /api/guestbook` (optional, Phase 7) (deferred, not built)

| Check | Status and detail |
|---|---|
| Purpose and actor | Anonymous visitor leaves a public note, moderated before display |
| Authorization | Public; origin check, honeypot, bot check, platform rate limit, plus a per-hash database window limit |
| Input handling | JSON only; small cap (4 KB); strict schema |
| Validation before spend | Yes (validate, then bot verification, then write) |
| **Side effects** | (1) One outbound bot-check request. (2) **One `INSERT`** into `guestbook_entries` with `status = 'pending'`, `moderated_at = NULL`, and a salted `ip_hash`. (3) One log line. No email, no cache invalidation (pending rows are not public). |
| Transaction boundary | Single-statement insert (atomic); no external call inside the transaction |
| Partial failure | Bot check fails → no row. Insert fails → 503 `FEATURE_UNAVAILABLE`, no row. A row is created only after every check passed. |
| Idempotency | Not idempotent; client guard plus rate limit; duplicates are visible in the moderation queue and can be rejected |
| Concurrency | Independent inserts; no read-modify-write |
| Least privilege | Runtime role `app_rw` has `SELECT`, `INSERT` on this table only; no `UPDATE`, `DELETE`, or DDL |
| Response hygiene | `201 { ok, status: "pending" }`; never echoes stored text back as HTML |
| Logging | No names, text, or hashes in logs |
| Cache and revalidation | None needed at submit time. Approved entries appear after moderation and the next revalidation of `/guestbook` |
| Tests required | Unit and integration against a real database: constraint violations, rate-limit window, plain-text rendering of hostile input; concurrent inserts |
| Docs | This file §3.5; `SYSTEM_DESIGN.md` BR-15, BR-16 |

### 4.4 `POST /api/views` (optional, Phase 7) (deferred, not built)

| Check | Status and detail |
|---|---|
| Purpose and actor | The project page reports a view; anonymous, best-effort |
| Authorization | Public; origin check, user-agent filtering for known crawlers, platform rate limit. **No bot-check token** (a visible challenge for a page view is unacceptable), so values are approximate by design (KI-9) |
| Input handling | JSON only; 1 KB cap; strict schema with a slug pattern |
| Validation before spend | Slug pattern check, then existence among published projects (content repository, no database call) |
| **Side effects** | (1) One atomic upsert: `INSERT … ON CONFLICT … DO UPDATE SET views = views + 1`, updating `updated_at`. (2) One log line at `debug` level only. |
| Transaction boundary | Single statement |
| Partial failure | Failure is swallowed by the client (no UI impact); the route returns 503 and nothing is retried |
| Idempotency | Intentionally not idempotent (each call counts once); noise is tolerated |
| Concurrency | Safe: increment is a single atomic statement, never read-modify-write |
| Least privilege | `app_rw`: `SELECT`, `INSERT`, `UPDATE` on `page_view_counters` only |
| Response hygiene | `204`, no body, `no-store` |
| Cache and revalidation | None; counters are not rendered into static pages (shown only if fetched client-side or via a revalidated server component) |
| Tests required | Concurrent increments produce an exact count; unknown or draft slug returns 404 and creates no row; crawler UA is ignored |
| Docs | This file §3.6 |

### 4.5 Non-HTTP mutators (checklist applies in spirit)

| Mutator | Required safeguards |
|---|---|
| `scripts/moderate-guestbook.ts` | Runs as the `moderator` role; transition is one `UPDATE … WHERE status = 'pending'`; reports "already moderated" when zero rows change; never prints entry text to shared logs |
| `scripts/prune-view-counters.ts` | Dry-run by default; requires an explicit flag to delete; logs counts only |
| Migrations | Forward-only with tested rollbacks; applied by CI with the `migrator` role; never at app startup |

---

## 5. Known Issues and Maintenance Rules

### 5.1 Known issues

**Status at 1 Dec 2026:** KI-1 (public values are read at build time), KI-3 (no rate limit is configured yet), and KI-6 (the Resend test sender is in use, so mail reaches only the owner's Resend account email) are live. KI-8 was confirmed in production: the contact form works with the production CSP. Issues about the database, view counters, and the guestbook are deferred with those features.

| ID | Issue | Impact | Mitigation or decision |
|---|---|---|---|
| **KI-1** | `NEXT_PUBLIC_*` values are **inlined at build time**, so changing one requires a rebuild, and preview and production need separate builds if these values differ. This qualifies the earlier "build once, promote" statement. | Mild departure from Twelve-Factor V | Only two public variables exist, both non-secret. Accept one build per environment, or serve these two values from server-rendered configuration if strict promotion is later required. |
| **KI-2** | If the mail provider accepts a message but the response is lost, the visitor sees an error and may retry, causing a duplicate email. | Occasional duplicate to the owner | Client submit guard; `Idempotency-Key` forwarded to the provider if supported (verify in provider documentation); the owner can recognize duplicates. No server-side store is added (KISS). |
| **KI-3** | Rate limiting is configured **outside the code** (platform firewall). In the portable container deployment there is no platform limiter. | A flood could reach the handler in the container fallback | Bot check still protects mail sending; for container deployments, put a reverse proxy rate limit in front (document the rule in the runbook). Proposed starting limit: 5 requests per 10 minutes per IP for `/api/contact`, adjustable. **Do not** implement in-memory limiting in serverless code. |
| **KI-4** | The handler fails **closed** if the bot-check service is unreachable (503). | Contact form unavailable during a provider outage | By design: the direct-email fallback is always visible. Revisit only if outages prove frequent. |
| **KI-5** | The honeypot returns success to bots, so client-reported analytics `contact_submit_success` events may include bot traffic that executes JavaScript. | Slightly inflated success counts | Rare in practice; treat the analytics metric as indicative. Server logs record honeypot hits separately. |
| **KI-6** | `CONTACT_FROM_EMAIL` must belong to a **verified sending domain**; this cannot be checked at startup. | An unverified domain causes 502 in production | Add a post-deploy smoke test that sends one test message; keep it in the release checklist. |
| **KI-7** | The origin check accepts requests with **no** `Origin` header (some tools and privacy modes omit it). | A scripted client could omit the header | Acceptable: the bot check and rate limit remain the real protections; the origin check blocks casual cross-site browser abuse only. |
| **KI-8** | The Content Security Policy must allow the bot-check script and iframe sources. A future CSP tightening can silently break the form. | Contact form fails in production only | An E2E test runs against the preview deployment **with the production CSP** and test bot-check keys. |
| **KI-9** | View counters (Phase 7) cannot use a bot check and include some crawler traffic. | Approximate numbers | Treat as indicative, never as analytics of record; use the cookieless analytics product for decisions. |
| **KI-10** | Contact messages are not stored. If delivery fails, the message exists only in the visitor's browser. | A lost message if the visitor leaves after a 502 | The UI keeps the typed values and shows the email fallback; Q2 (store messages?) remains open in `SYSTEM_DESIGN.md` §6. |
| **KI-11** | Single-use bot tokens mean a failed send requires a fresh token. | Visitor may need to complete the check again after 502/503 | The client resets the widget automatically per §3.1; copy tells the visitor what to do. |
| **KI-12** | Provider API shapes (email and bot-check) can change. | Adapter breakage | Provider calls live only in two adapters guarded by contract tests; upgrade SDKs only with the contract suite green. |

### 5.2 Maintenance rules

| ID | Rule | Enforcement |
|---|---|---|
| **M-1** | **No route without an entry here.** Every `route.ts` and special route file must appear in §3 with its source files. | CI script lists `src/app/**/route.ts` and generated route files and fails if any is missing from this document |
| **M-2** | **No variable without an entry here.** A new env var must be added to the Zod module, `.env.example`, §1.2, and §1.3 if it has dependencies. | CI compares the Zod schema keys with this table and with `.env.example` |
| **M-3** | A mutating route cannot merge without its §4 checklist completed in the PR. | PR template and reviewer sign-off |
| **M-4** | **No PATCH or DELETE HTTP routes** without a written design review. Prefer scripts with narrowly scoped database roles. | Review rule; E2E asserts no such routes exist |
| **M-5** | Error codes are **additive only**; a code's meaning is never changed or reused. | Review rule; tests assert the catalog |
| **M-6** | Validate before spending: free local validation precedes any external call or single-use token consumption. | Unit tests assert call order with fake ports |
| **M-7** | Source mappings stay true: every path in §3 must exist. | CI file-existence check over the tables |
| **M-8** | **Secret rotation:** rotate the mail key and bot-check secret every 90 days, and immediately on suspected exposure. Procedure: create the new key, update the host secret store, redeploy, verify with a test message, revoke the old key. | Calendar reminder; runbook entry |
| **M-9** | Logs never contain personal data or secrets. | Logger redaction tests; secret scan |
| **M-10** | Every API response sends `Cache-Control: no-store`. | Integration test over every status |
| **M-11** | Optional routes stay unregistered unless `FEATURE_DB=true`; they return 404 otherwise. | Integration test with the flag off |
| **M-12** | Adapter changes (mail, bot check) require the shared contract suite to pass for **both** the real and fake adapters. | CI |
| **M-13** | Breaking changes: since the API is same-origin and consumed only by this site, ship client and server together. If an external consumer is ever added, version under `/api/v1` and freeze old behavior. | Review rule |
| **M-14** | Update this document's date and change log with every API or config change. | PR checklist |

### 5.3 Change log

| Date | Version | Change |
|---|---|---|
| 28 Nov 2026 | 1.0 | Initial reference: contact route, health route, optional guestbook and view routes, environment variables, refinements R1 to R7 |

---

## 6. Open Items for the API

These add to the open questions in `SYSTEM_DESIGN.md` §6 and `SCREEN_FLOWS.md` §7.

| ID | Question | Default assumed | Status |
|---|---|---|---|
| A1 | Do you want the optional `Idempotency-Key` flow, or keep the simpler "client guard only" approach? | Include the header (cheap; provider support to be confirmed) | **Done:** the header is implemented and forwarded to Resend; confirm in Resend's documentation that it is honored |
| A2 | Contact rate limit: is 5 requests per 10 minutes per IP acceptable, or do you expect shared networks (campus, office) that need a higher limit? | 5 per 10 minutes | Open: no rate limit is configured yet (Vercel Firewall, plan-dependent) |
| A3 | Should the uptime monitor hit `/api/health` or the home page? | `/api/health` for the container, home page for the external monitor | **Partly done:** `/api/health` exists; no external monitor yet |
| A4 | Do you want a per-project share image (extra route work) or one default image? | One default image | **Applied:** one generated share image; project pages use their cover |
| A5 | If Q2 changes to "store contact messages", should that be a new table or stay out of scope? | Out of scope; would require a revision of `SYSTEM_DESIGN.md` | Out of scope |
