# CI_CD_ROADMAP.md

**Project:** Personal Portfolio (internship and job applications)
**Status:** v1.1, reviewed 1 Dec 2026. **The site is deployed on Vercel (Target A).** The VPS and container sections (§2, §3, §5) are a **deferred reference design**, not a description of what runs today. The Twelve-Factor checklist (§1) and the CI requirements (§4) apply now; §4 says which jobs exist.
**Companion documents:** [`REQUIREMENTS.md`](REQUIREMENTS.md), `TECHNICAL_PLAN.md`, `SYSTEM_DESIGN.md`, `SCREEN_FLOWS.md`, `design_guidelines.md`, `API.md`
**Scope:** how the code becomes a running, secure, observable site: Twelve-Factor compliance, containers, environments, the GitHub Actions pipeline, and the VPS deployment choreography including zero-downtime swaps and migrations.

---

## Current state (1 Dec 2026)

| Area | Today |
|---|---|
| Hosting | Vercel Hobby plan at `https://michaeljohnfelices.vercel.app`; every push to `main` deploys to production; every pull request gets a preview |
| CI | `.github/workflows/ci.yml` with two jobs: `verify` (validate content, lint, type check, tests, build) and `security` (`npm audit` for high severity in production dependencies) |
| Updates | Dependabot weekly for npm and GitHub Actions; TypeScript and `@types/node` major versions are ignored on purpose |
| Environments | Production (`APP_ENV=production`) and Preview (`APP_ENV=staging`, test bot-check keys, `noindex`) |
| Secrets | In Vercel's environment settings only; never in Git |
| Not built | Dockerfile and compose, registry, VPS scripts, E2E and Lighthouse and header checks in CI, scheduled jobs, uptime monitoring |

**Phase status:**

| Phase | Status |
|---|---|
| P0 Repository hygiene | Partly done: Dependabot and CI exist; branch protection, push protection, and SHA-pinned actions are not confirmed |
| P1 CI quality gates | Partly done: `verify` and `security` exist; E2E, Lighthouse, header, contrast, and API-docs checks do not |
| P2 Containerization | Not built |
| P3 to P5 Registry, staging host, gated production | Deferred; Vercel provides hosting, previews, and TLS instead |
| P6 Hardening and operations | Not built |
| P7 Migration pipeline | Deferred with the database |

---

## 0. Summary, Decisions, and Refinements

### 0.1 Deployment targets

The earlier documents named **Vercel** as the primary host and a **container** as the portable fallback. You have now asked for a VPS choreography, so this document specifies the VPS path in full and keeps Vercel as a documented alternative. The CI half (§4) is identical for both.

| Concern | Target A: Vercel | Target B: VPS with Docker (specified here) |
|---|---|---|
| Ops burden | Very low | Moderate: you own the host, patching, TLS, backups |
| Zero-downtime deploys | Built in | You build it (§5, blue/green with an atomic upstream swap) |
| Rate limiting and WAF | Platform firewall | You configure it at the reverse proxy (closes `API.md` KI-3 for this target) |
| Cost | Free tier | A small VPS (1 vCPU and 1 to 2 GB RAM is sufficient for this site) |
| Control and learning value | Lower | High; strong evidence of DevOps skill for a portfolio |
| Single point of failure | Provider-managed redundancy | **Yes**: one host (see KI-C1) |

**Recommendation:** if the priority is a reliable launch for internship applications, start on Target A and keep Target B as the next milestone. If showcasing deployment skill is part of the goal, use Target B from the start. Either way, build the container (§2) first, because it serves both. This is open question O1 (§8).

### 0.2 Refinements this document makes to earlier documents

Where this document differs, **this document wins**; update the earlier one.

| # | Earlier statement | Refinement | Reason |
|---|---|---|---|
| C1 | `API.md` §1.3 keyed adapter rules to `NODE_ENV=production` | Add **`APP_ENV`** (`local`, `ci`, `staging`, `production`). Real adapters (Resend, Turnstile) and `https` are required when `APP_ENV` is `staging` or `production`. `NODE_ENV` stays a framework setting. | Framework tooling forces `NODE_ENV=production` for any production build, including CI test runs, so it cannot distinguish "production" from "a production-mode build in CI". |
| C2 | `API.md` env table | Add **`RELEASE_SHA`** (build-time, non-secret). Returned as the `X-Release` response header from `GET /api/health`. | The deploy script must prove the new version is the one answering. |
| C3 | `TECHNICAL_PLAN.md` §9.1: "build once, promote the same artifact" | **One image per environment from the same commit**, differing only in build arguments (the public values). Confirms `API.md` KI-1. | `NEXT_PUBLIC_*` values are inlined at build time. |
| C4 | `API.md` KI-3: rate limiting is external | On the VPS it is defined in the reverse proxy's configuration file (§5.4), versioned in the repository. | Makes the control reviewable and testable |
| C5 | `TECHNICAL_PLAN.md` §9.4: "container fallback" | The container becomes the **deployable unit** for Target B, with a read-only filesystem, dropped capabilities, and a digest-pinned image reference. | Hardening required for a self-managed host |

---

## 1. Twelve-Factor App Compliance Checklist

**Legend:** Compliant, Compliant with note, or Qualified (a deliberate, documented departure).

| # | Factor | Status | How this project meets it | Verified by |
|---|---|---|---|---|
| I | **Codebase:** one codebase, many deploys | Compliant | One Git repository; staging and production are deploys of the same code | Branch protection; both images carry the same commit SHA in an OCI label |
| II | **Dependencies:** explicitly declared and isolated | Compliant | `package.json` plus a committed `package-lock.json`; `npm ci` everywhere; pinned Node via `.nvmrc` and the image tag; no reliance on host tools | CI install step fails on lockfile drift |
| III | **Config:** stored in the environment | Compliant | All environment-specific values come from environment variables validated at startup (`API.md` §1); nothing environment-specific in Git or the image except the public build arguments | Startup validation; secret scan of repo and client bundle |
| IV | **Backing services:** attached resources | Compliant | Resend, the bot-check provider, and (Phase 7) PostgreSQL are reached through ports and URLs from config; swapping one is a configuration and adapter change | Adapter contract tests |
| V | **Build, release, run:** strict separation | Qualified | Build (CI creates an image), release (image digest plus that environment's config), run (container). **Qualification:** public variables are baked in, so there is one image per environment from the same commit (C3) | Image labels record commit SHA; deploy references an immutable **digest**, never a mutable tag |
| VI | **Processes:** stateless, share-nothing | Compliant | App containers keep no state on disk (read-only root filesystem; temp cache in memory); nothing persists between requests. The only stateful pieces are the edge's certificate store and the env files on the host, both outside the app | Container runs read-only in staging; E2E passes |
| VII | **Port binding:** self-contained, exports a port | Compliant | The app is a Node server on `PORT` (3000); the reverse proxy routes to it | Health check hits the port directly |
| VIII | **Concurrency:** scale out via the process model | Compliant with note | Scale by running more identical containers. The two blue/green slots can serve simultaneously. Practical ceiling is the single VPS (KI-C1) | Load test in Phase 5 |
| IX | **Disposability:** fast start, graceful shutdown | Compliant with note | Starts in seconds; handles `SIGTERM` with a 20-second grace period; the container runs as PID 1 under an init process so signals and zombies are handled. **Verify in staging** that the framework's standalone server exits cleanly on `SIGTERM` | Staging drill: stop under load, assert no failed requests |
| X | **Dev/prod parity:** keep environments similar | Compliant with note | Same Dockerfile, same base image, same Compose structure, same reverse proxy configuration across local, staging, production. Differences are values, not structure. Staging uses real adapters with test keys and a test inbox | Environment table (§3); staging smoke tests |
| XI | **Logs:** treat as event streams | Compliant | App writes structured JSON to stdout only; the container runtime captures it with **rotation** (10 MB x 5 files) so logs cannot fill the disk; no log files in the app | Disk-usage alert; log redaction tests (`API.md` M-9) |
| XII | **Admin processes:** one-off processes | Compliant | Maintenance runs as one-off containers from the **same image** (`docker compose run --rm`): content validation, link check, and (Phase 7) migrations and moderation | Scripts live in the repo and are exercised in CI |

**Beyond the twelve (also enforced here):** least-privilege credentials (§5.2), reproducible builds (digest pinning), vulnerability scanning (§4), observability (health endpoint, release header, uptime monitor), and a tested rollback (§5.8).

---

## 2. Containerization Strategy

### 2.1 Goals

Small, reproducible, non-root image; no secrets inside; the same Dockerfile serves local development, CI, staging, and production; the final image contains only what the running server needs.

### 2.2 `Dockerfile` (multi-stage reference)

```dockerfile
# syntax=docker/dockerfile:1
# Pin the base image by digest in practice (see maintenance rule M-C3).
ARG NODE_VERSION=<match .nvmrc>
FROM node:${NODE_VERSION}-alpine AS base
ENV NEXT_TELEMETRY_DISABLED=1
WORKDIR /app

# ---- deps: install with the lockfile only (maximizes layer cache) ----
FROM base AS deps
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci

# ---- dev: used only by local Compose (hot reload) ----
FROM base AS dev
COPY --from=deps /app/node_modules ./node_modules
COPY . .
CMD ["npm", "run", "dev", "--", "--hostname", "0.0.0.0"]

# ---- build: validate content, then compile ----
FROM base AS build
# Non-secret, environment-specific build arguments ONLY. Never pass secrets here:
# build arguments are visible in image history.
ARG SITE_URL
ARG NEXT_PUBLIC_TURNSTILE_SITE_KEY
ARG NEXT_PUBLIC_ANALYTICS_DOMAIN
ARG RELEASE_SHA
ENV SITE_URL=$SITE_URL \
    NEXT_PUBLIC_TURNSTILE_SITE_KEY=$NEXT_PUBLIC_TURNSTILE_SITE_KEY \
    NEXT_PUBLIC_ANALYTICS_DOMAIN=$NEXT_PUBLIC_ANALYTICS_DOMAIN \
    RELEASE_SHA=$RELEASE_SHA
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# next.config.ts sets output: "standalone"
RUN npm run validate:content && npm run build

# ---- migrate: Phase 7 only; carries migrations and the runner, nothing else ----
FROM base AS migrate
COPY --from=deps /app/node_modules ./node_modules
COPY migrations ./migrations
COPY scripts/run-migrations.mjs ./scripts/run-migrations.mjs
USER node
CMD ["node", "scripts/run-migrations.mjs"]

# ---- runner: the only stage that ships ----
FROM node:${NODE_VERSION}-alpine AS runner
ARG RELEASE_SHA
LABEL org.opencontainers.image.source="https://github.com/<owner>/<repo>" \
      org.opencontainers.image.revision="${RELEASE_SHA}"
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 HOSTNAME=0.0.0.0 RELEASE_SHA=${RELEASE_SHA}
WORKDIR /app
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
# Startup validation helper, runnable as: node scripts/check-env.mjs
COPY --from=build --chown=node:node /app/scripts/check-env.mjs ./scripts/check-env.mjs
USER node
EXPOSE 3000
STOPSIGNAL SIGTERM
HEALTHCHECK --interval=15s --timeout=3s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
# Run node directly (not via a package manager) so it is PID 1 and receives signals.
CMD ["node", "server.js"]
```

**Design notes**

| Decision | Reason |
|---|---|
| Multi-stage with a minimal `runner` | Build tools, dev dependencies, tests, and source never ship; smaller attack surface |
| `npm ci` and a lockfile-only `deps` stage | Reproducible installs; dependency layer is cached until the lockfile changes |
| Build arguments only for non-secret public values | Secrets in build arguments persist in image history; runtime secrets arrive only through the environment (Factor III) |
| `USER node` | Never run as root |
| `HEALTHCHECK` with `node -e fetch(...)` | Alpine images have no `curl`; avoids installing extra tooling |
| Standalone output | Smallest runtime payload; self-contained server |
| `migrate` stage separate from `runner` | Migration credentials and tooling never exist in the runtime image (PoLP, `SYSTEM_DESIGN.md` §5.2) |
| No content directory in `runner` at launch | Pages are prerendered at build; add the content directory only if a runtime route reads it (Phase 7 slug check) |
| Image labels with commit SHA | Traceability from a running container back to a commit |

### 2.3 `.dockerignore`

```
.git
.github
node_modules
.next
.env
.env.*
!.env.example
tests
coverage
playwright-report
*.md
!README.md
deploy
```

### 2.4 Image tagging and identity

| Tag or reference | Purpose |
|---|---|
| `ghcr.io/<owner>/<repo>:sha-<commit>-staging` | Staging image for a commit |
| `ghcr.io/<owner>/<repo>:sha-<commit>-production` | Production image for the same commit |
| `@sha256:<digest>` | **What deployments actually reference.** Immutable; a tag can be moved, a digest cannot |
| `latest` | **Never used for deployment** |

### 2.5 Local `compose.yaml` (development and production-like runs)

```yaml
name: portfolio-local

services:
  # Hot-reload development: `docker compose --profile dev up`
  dev:
    profiles: [dev]
    build: { context: ., target: dev }
    ports: ["127.0.0.1:3000:3000"]
    env_file: [.env.local]
    environment: { APP_ENV: local }
    volumes:
      - ./:/app
      - /app/node_modules        # keep container's dependencies, not the host's

  # Production-like image: `docker compose --profile prod-like up --build`
  app:
    profiles: [prod-like]
    build:
      context: .
      target: runner
      args:
        SITE_URL: http://localhost:3000
        RELEASE_SHA: local
    ports: ["127.0.0.1:3000:3000"]
    env_file: [.env.local]
    environment: { APP_ENV: local }
    init: true
    read_only: true
    tmpfs: ["/tmp", "/app/.next/cache:uid=1000,gid=1000"]
    cap_drop: [ALL]
    security_opt: ["no-new-privileges:true"]

  # Phase 7 only: `docker compose --profile db up`
  db:
    profiles: [db]
    image: postgres:<pinned-version>
    environment:
      POSTGRES_DB: portfolio
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: local-only-password   # local development value, never reused
    ports: ["127.0.0.1:5432:5432"]
    volumes: [dbdata:/var/lib/postgresql/data]
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres -d portfolio"]
      interval: 5s
      timeout: 3s
      retries: 10

  migrate:
    profiles: [db]
    build: { context: ., target: migrate }
    depends_on: { db: { condition: service_healthy } }
    environment:
      MIGRATOR_DATABASE_URL: postgres://postgres:local-only-password@db:5432/portfolio

volumes:
  dbdata: {}
```

Ports bind to `127.0.0.1` only so a development server is never exposed to the network. The `prod-like` profile exercises the real runtime constraints (read-only filesystem, no capabilities) locally, which catches "works in dev, fails in production" problems early.

### 2.6 Container hardening requirements (apply to every environment)

| Control | Setting |
|---|---|
| User | Non-root (`node`) |
| Filesystem | `read_only: true`; writable memory-backed `/tmp` and the framework cache directory only |
| Capabilities | `cap_drop: [ALL]` |
| Privilege escalation | `no-new-privileges:true` |
| Resources | `mem_limit` about 384 MB and `cpus` about 0.5 per slot, `pids_limit: 200` (tune after load testing) |
| Init process | `init: true` |
| Restart | `unless-stopped` |
| Logs | `json-file` with `max-size: 10m`, `max-file: 5` |
| Secrets | Environment file on the host, mode 0600; never in the image, build arguments, or Compose files |
| Image | Pinned by digest; scanned in CI; rebuilt at least weekly for base-image patches |

---

## 3. Environment Orchestration: Staging vs. Production

### 3.1 Topology

Both environments run as separate Compose projects behind one shared edge proxy. **Recommended starting point:** staging on the same VPS under a subdomain (lowest cost). **Upgrade path:** move staging to its own small host once the site matters, since a shared host means shared failure (KI-C2).

```
Internet -> Traefik (80/443, TLS, rate limits)
              |-- example.com          -> portfolio-production (blue | green)
              '-- staging.example.com  -> portfolio-staging    (blue | green)
```

### 3.2 Environment matrix

| Aspect | Staging | Production |
|---|---|---|
| Purpose | Proving ground: full integration check before release | Serves visitors |
| Hostname | `staging.example.com` | `example.com` (plus `www` redirect) |
| Trigger | Automatic on every merge to `main` | Manual approval of a staged commit |
| GitHub Environment | `staging` (no reviewers) | `production` (**required reviewer**; branch limited to `main`) |
| `APP_ENV` | `staging` | `production` |
| `SITE_URL` | `https://staging.example.com` | `https://example.com` |
| Image | `sha-<commit>-staging` by digest | `sha-<commit>-production` by digest (built and scanned before approval) |
| Mail | `MAILER_DRIVER=resend` to a **test inbox** or the provider's test recipient (confirm current test addresses in its documentation) | `resend` to your real inbox |
| Bot check | Cloudflare **test keys** (always-pass pair for smoke tests; always-fail pair for failure tests; confirm current values in the provider documentation) | Real keys |
| Analytics | Disabled (`NEXT_PUBLIC_ANALYTICS_DOMAIN` unset) | Enabled |
| Access control | **HTTP basic auth** at the proxy, except `/api/health`; `X-Robots-Tag: noindex, nofollow` on every response; `robots.txt` disallows all | Public |
| Rate limit on `/api/contact` | Same rule as production (parity) | Average 1 per 2 minutes with burst 5, approximating "5 per 10 minutes" (`API.md` A2) |
| Resource limits | Same as production | Same |
| Log retention | Rotation only | Rotation only |
| Database | `FEATURE_DB=false` until Phase 7; then a **separate** database | `FEATURE_DB=false` until Phase 7 |
| Secrets location | Host env file `/opt/portfolio/staging/app.env` (0600) | Host env file `/opt/portfolio/production/app.env` (0600) |
| Rollback | Same mechanism (practice here) | Same mechanism |

### 3.3 Where each kind of value lives (least privilege)

| Value | Stored | Why |
|---|---|---|
| App runtime secrets (`RESEND_API_KEY`, `TURNSTILE_SECRET_KEY`, later `DATABASE_URL`, `IP_HASH_SALT`) | **On the VPS only**, in the per-environment env file | CI never sees them; a compromised workflow cannot leak them |
| Public build values (`SITE_URL`, `NEXT_PUBLIC_*`, `RELEASE_SHA`) | GitHub Environment **variables** | Not secret; needed at build time |
| Deploy credentials (SSH private key, host, user, pinned host key) | GitHub Environment secrets and variables, **scoped per environment** | The staging key cannot deploy production |
| Registry pull credential | The job's ephemeral `GITHUB_TOKEN`, passed over SSH for one deploy | No long-lived registry token stored on the host (verify package-read access in repository settings) |
| Migration credentials (Phase 7) | `migrate.env` on the VPS, readable only during the migration step | The runtime role cannot run DDL |
| Staging basic-auth password | VPS (hashed) and the `staging` GitHub Environment secret for smoke tests | Smoke tests must authenticate |

### 3.4 Configuration drift control

Compose files, proxy configuration, and scripts live in `deploy/` in the repository and are **synced to the host only by a separate, rarely-run, protected workflow** (`infra-sync`, §4.4) using a different SSH key. Release deployments change only the image reference. Hand edits on the host are prohibited except for secrets files; a weekly job compares host and repository checksums and alerts on drift.

---

## 4. CI/CD Workflow Requirements (GitHub Actions)

### 4.1 Repository settings

| Setting | Requirement |
|---|---|
| Branch protection on `main` | Pull request required; all required checks pass; branch up to date; no force pushes; linear history; (optionally) required review. Even as a sole maintainer the **status checks** are the control |
| `CODEOWNERS` | You, for `deploy/`, `.github/`, `Dockerfile`, and `migrations/` |
| Default workflow permissions | Read-only (`contents: read`); jobs request more explicitly |
| Actions policy | Only actions from verified creators or an explicit allow-list; **every action pinned to a full commit SHA** (with a version comment) |
| Environments | `staging` and `production` as in §3.2 |
| Secret scanning and push protection | Enabled |
| Dependency graph and alerts | Enabled; Dependabot (or equivalent) for npm, Docker base image, and GitHub Actions |

### 4.2 Workflows

| Workflow | Triggers | Purpose |
|---|---|---|
| `ci.yml` | Pull request; push to `main` | Verify quality gates (§4.3) |
| `release.yml` | After `ci.yml` succeeds on `main` | Build, scan, deploy staging, smoke test, then gated production deploy |
| `rollback.yml` | Manual dispatch (environment input) | Flip to the previous slot or deploy a chosen digest |
| `scheduled.yml` | Weekly | Link check, dependency audit, base-image rebuild, host drift check |
| `infra-sync.yml` | Manual dispatch; protected environment | Copy `deploy/` to the VPS; the only workflow with the infrastructure key |

### 4.3 `ci.yml`: required jobs and gates

**Status:** only `verify` (without coverage thresholds) and `security` exist in the shipped `ci.yml`. The other jobs in this table are planned.

All jobs set `timeout-minutes`, use `concurrency` to cancel superseded runs on pull requests, and run on pinned runner images.

| Job | Steps | Fails the build when |
|---|---|---|
| `verify` | Checkout; set up Node from `.nvmrc` with package-manager caching; `npm ci`; **content validation**; lint (which includes the layer-boundary rules); type check; unit and integration tests | Any step fails; coverage below thresholds on `domain` and `application` (target 90%) |
| `security` | Secret scan on the repository; dependency audit for production dependencies; dependency review on pull requests (new vulnerable or disallowed-license packages) | Any high or critical finding without a recorded exception |
| `docker-build` | Build the `runner` image (no push) with Buildx and registry-backed layer cache; scan the image | Build fails; fixable high or critical vulnerabilities in the image |
| `e2e` | Run the built container with `APP_ENV=ci`; Playwright (Chromium, Firefox, WebKit; mobile and desktop viewports) on the journeys in `SCREEN_FLOWS.md`; axe on every route in both themes; failure states exercised by intercepting `/api/contact` in the browser | Any failing journey, any critical or serious axe violation |
| `lighthouse` | Lighthouse CI against the running container (mobile profile) | Below budgets: score under 95, LCP at least 2.5 s, CLS at least 0.1, INP at least 200 ms |
| `headers-check` | Request the running container and assert the security headers from `design_guidelines.md` and `API.md` (CSP, HSTS, nosniff, referrer policy, permissions policy, frame-ancestors) | Any header missing or weakened |
| `contrast-check` | Recompute every token pair from `tokens.css` | Any pair under its required ratio |
| `api-docs-check` | Compare routes and env keys with `API.md` (rules M-1, M-2, M-7) | Undocumented route, variable, or missing source file |

Artifacts kept: Playwright report and traces, Lighthouse reports, coverage. Required status checks on `main` are `verify`, `security`, `docker-build`, `e2e`, `lighthouse`, `headers-check`, `contrast-check`, and `api-docs-check`.

**Note:** CI end-to-end tests run with `APP_ENV=ci` (fake mailer and no-op bot check), so the real third-party widget and the production Content Security Policy are covered **after** deployment by the staging smoke test (§4.5), which resolves `API.md` KI-8.

### 4.4 `release.yml`: stages and requirements

```
build-images -> scan -> deploy-staging -> smoke-staging -> [approval] -> deploy-production -> smoke-production
                                                                    \-> auto-rollback on smoke failure
```

| Stage | Requirements |
|---|---|
| `build-images` | Permissions: `contents: read`, `packages: write`. Build **two images** from the same commit with Buildx (`target: runner`), passing the public build arguments for each environment and `RELEASE_SHA`. Push to GHCR. Record each image **digest**. Generate an SBOM and build provenance attestation (recommended). |
| `scan` | Vulnerability scan of both digests; fail on fixable high or critical findings. |
| `deploy-staging` | `environment: staging`. `concurrency: deploy-staging` with `cancel-in-progress: false` (**never cancel a deploy mid-flight**). Runs the SSH step below. |
| `smoke-staging` | Runs `scripts/smoke.sh` against `https://staging.example.com` with the basic-auth credential (§4.5). On failure: invoke rollback for staging and fail the workflow. |
| Approval | The `production` environment's required reviewer approves the **staged commit**. Because the production image was already built and scanned, approval only releases a known artifact. |
| `deploy-production` | `environment: production`. Same SSH step with the production key and the production image digest. `concurrency: deploy-production`, no cancellation. |
| `smoke-production` | Runs `scripts/smoke.sh` against the live site (read-only checks only: no contact submission). On failure: automatic rollback to the previous slot. |

**The SSH deploy step (requirements, not a copy-paste script)**

| Requirement | Detail |
|---|---|
| Key handling | Write the environment-scoped private key to a temporary file with mode 0600; remove it at the end of the job |
| Host verification | `StrictHostKeyChecking=yes` with the **pinned host key** from `SSH_KNOWN_HOSTS` (an environment variable); never `ssh-keyscan` during a deploy (that trusts whatever answers) |
| Command | A single forced-command invocation, such as: `deploy production ghcr.io/<owner>/<repo>@sha256:<digest>` |
| Registry credential | Pipe the job's `GITHUB_TOKEN` to the remote command's standard input; the host logs in for the pull and logs out at exit |
| Exit status | The remote script's exit code becomes the job's status; non-zero means the previous version is still serving |
| Output | The deploy log is streamed into the Actions log (it contains no secrets by construction) |

### 4.5 Smoke tests (`scripts/smoke.sh <base-url>`)

| Check | Pass condition |
|---|---|
| `GET /api/health` | 200; body `ok`; `X-Release` equals the expected commit SHA |
| `GET /`, `/projects`, `/about`, `/contact`, `/privacy` | 200 and a single `<h1>` each |
| A known project page and the 404 page | 200 and 404 respectively |
| `GET /sitemap.xml`, `/robots.txt`, `/resume.pdf` | 200 with correct content types |
| Security headers | Present and exact (same assertions as `headers-check`) |
| `GET /api/contact` | 405 with an `Allow` header |
| Redirect of an old slug (from the content set) | 308 to the new path |
| **Staging only:** a real `POST /api/contact` using the test bot-check token and a test recipient | 200 (proves the widget configuration, the Content Security Policy, the mail key, and the verified sender end to end; resolves `API.md` KI-6) |
| **Staging only:** repeated `POST` beyond the limit | 429 with `Retry-After` |
| TLS | Certificate valid for at least 14 more days; HTTP redirects to HTTPS |

### 4.6 `scheduled.yml` (weekly)

Link check (`scripts/check-links.ts`), dependency audit, rebuild of staging and production images to pick up base-image patches (deployed through the normal gated flow), host drift check (§3.4), and a certificate-expiry check.

### 4.7 Supply-chain and CI security rules

- Least-privilege `permissions` per job; no workflow has `write-all`.
- No `pull_request_target` with checkout of untrusted code; workflows from forks never receive secrets.
- Third-party actions pinned to commit SHAs; update PRs reviewed.
- No secrets in logs; mask any generated values; never echo environment.
- Production deploy only from `main`, only by approval, only of an already-scanned digest.

---

## 5. VPS Deployment Choreography

### 5.1 Overview of the design

| Element | Choice | Why |
|---|---|---|
| Edge proxy | **Traefik**, using only its **file provider** | Built-in automatic certificates, built-in rate limiting and basic auth, and no need to mount the Docker socket (which would be a root-equivalent exposure) |
| App slots | Two identical containers per environment: **blue** and **green** | One serves while the other is replaced |
| The swap | Atomically rewrite one small file that names the active slot; the proxy hot-reloads it | Instant, deterministic, no restart, no reliance on health-check timing |
| Rollback | The previous slot stays on disk (stopped) with its previous image | Rollback is seconds, not a rebuild |
| Delivery | CI builds and pushes; CI then runs a **forced-command SSH** that makes the host pull by digest | The CI key can do exactly one thing |

### 5.2 Host bootstrap (one time, per server)

| # | Step | Detail |
|---|---|---|
| 1 | Provision | A current Ubuntu LTS server; note region and size (O2); set the hostname and timezone to UTC; enable time synchronization |
| 2 | Users | Create a non-root `deploy` user; **disable root login and password authentication**; key-only SSH |
| 3 | SSH hardening | `PermitRootLogin no`, `PasswordAuthentication no`, `AllowUsers deploy`, limit authentication attempts; run an intrusion-ban service for repeated failures |
| 4 | Firewall | Default deny incoming; allow 22, 80, 443. (Hosted runner IP ranges are too broad to allow-list, so SSH exposure is mitigated by key-only access, the forced command, and the ban service) |
| 5 | Patching | Enable unattended security updates; schedule reboots in a low-traffic window (KI-C1) |
| 6 | Docker | Install Docker Engine and the Compose plugin from Docker's official repository; set daemon log defaults (`json-file`, size and file limits); add `deploy` to the `docker` group (**understand that this is root-equivalent**, KI-C4) |
| 7 | Directory layout | Create the tree in §5.3 owned by `deploy`; env files mode 0600 |
| 8 | Network | `docker network create edge` (created by the edge stack) |
| 9 | Edge | Place `deploy/edge/*` and start Traefik (§5.4) |
| 10 | DNS | `A` and `AAAA` records for the apex, `www`, and `staging`; low TTL (300 s) during the first deployments |
| 11 | CI access | Generate **separate ed25519 keys** for `staging`, `production`, and `infra-sync`; install each public key with the options in §5.5; store private keys in the matching GitHub Environments |
| 12 | Seed secrets | Create each `app.env` by hand from `.env.example`, filled with real values; set mode 0600 |
| 13 | First release | Run the first deploy to staging, then production (§5.6) |
| 14 | Monitoring | External uptime check on `/api/health` and on the home page; alerts for disk above 80%, certificate expiry under 14 days, and repeated container restarts |
| 15 | Backups | Back up `acme.json` (certificates; they can be reissued), env files (encrypted, off-host), and the `deploy/` tree (already in Git). A fresh bootstrap plus a deploy fully rebuilds a lost host because Profile A has no application data |

### 5.3 Host directory layout

```
/opt/portfolio/
├─ bin/
│  ├─ config                    IMAGE_REPO, DRAIN_SECONDS, HEALTH_TIMEOUT, REGISTRY_USER
│  ├─ deploy-entrypoint         forced command: validates arguments, dispatches
│  ├─ deploy.sh                 §5.6
│  └─ rollback.sh               §5.8
├─ edge/
│  ├─ compose.yaml              Traefik
│  ├─ traefik.yml               static configuration
│  ├─ dynamic/
│  │  ├─ routes.yml             routers and middlewares (versioned)
│  │  ├─ upstream-staging.yml   REWRITTEN BY deploy.sh (active slot)
│  │  └─ upstream-production.yml
│  └─ secrets/staging.htpasswd  basic-auth hashes (mode 0600)
├─ staging/
│  ├─ compose.yaml              app slots
│  ├─ app.env                   runtime secrets (mode 0600)
│  ├─ slots.env                 IMAGE_BLUE / IMAGE_GREEN (written by deploy.sh)
│  ├─ state/active              "blue" or "green"
│  ├─ releases.log              append-only deploy history
│  └─ hooks/migrate.sh          present only when FEATURE_DB=true
└─ production/                  same shape as staging
```

### 5.4 Edge configuration (Traefik, file provider)

**`edge/compose.yaml`**

```yaml
name: portfolio-edge
services:
  traefik:
    image: traefik:<pinned-version>        # pin by digest in practice
    restart: unless-stopped
    command: ["--configFile=/etc/traefik/traefik.yml"]
    ports: ["80:80", "443:443"]
    volumes:
      - ./traefik.yml:/etc/traefik/traefik.yml:ro
      - ./dynamic:/etc/traefik/dynamic:ro  # mount the DIRECTORY so atomic renames are seen
      - ./secrets:/etc/traefik/secrets:ro
      - letsencrypt:/letsencrypt
    networks: [edge]
    read_only: true
    tmpfs: ["/tmp"]
    cap_drop: [ALL]
    cap_add: [NET_BIND_SERVICE]
    security_opt: ["no-new-privileges:true"]
    healthcheck:
      test: ["CMD", "traefik", "healthcheck", "--ping"]
      interval: 15s
      timeout: 3s
      retries: 3
    logging: { driver: json-file, options: { max-size: "10m", max-file: "5" } }
networks:
  edge: { name: edge }
volumes:
  letsencrypt: {}
```

**`edge/traefik.yml`** (static)

```yaml
entryPoints:
  web:
    address: ":80"
    http:
      redirections:
        entryPoint: { to: websecure, scheme: https }
  websecure:
    address: ":443"
providers:
  file:
    directory: /etc/traefik/dynamic
    watch: true
certificatesResolvers:
  le:
    acme:
      email: you@example.com
      storage: /letsencrypt/acme.json
      httpChallenge: { entryPoint: web }
api: { dashboard: false }          # no dashboard, no insecure API
ping: {}
log: { level: INFO }
accessLog:
  format: json
  fields:
    headers: { defaultMode: drop } # do not log request headers (cookies, tokens)
```

**`edge/dynamic/routes.yml`** (versioned; replace the example hostnames)

```yaml
http:
  middlewares:
    contact-ratelimit:
      rateLimit: { average: 1, period: 2m, burst: 5 }   # approximates 5 per 10 minutes per IP
    staging-auth:
      basicAuth: { usersFile: /etc/traefik/secrets/staging.htpasswd }
    staging-noindex:
      headers: { customResponseHeaders: { X-Robots-Tag: "noindex, nofollow" } }
    retry-connect:
      retry: { attempts: 2, initialInterval: 100ms }
    www-to-apex:
      redirectRegex: { regex: "^https://www\\.(.*)", replacement: "https://${1}", permanent: true }

  routers:
    production-health:
      rule: "Host(`example.com`) && Path(`/api/health`)"
      entryPoints: [websecure]
      tls: { certResolver: le }
      service: portfolio-production
      priority: 30
    production-contact:
      rule: "Host(`example.com`) && Path(`/api/contact`)"
      entryPoints: [websecure]
      tls: { certResolver: le }
      middlewares: [contact-ratelimit]
      service: portfolio-production
      priority: 20
    production:
      rule: "Host(`example.com`)"
      entryPoints: [websecure]
      tls: { certResolver: le }
      middlewares: [retry-connect]
      service: portfolio-production
      priority: 10
    production-www:
      rule: "Host(`www.example.com`)"
      entryPoints: [websecure]
      tls: { certResolver: le }
      middlewares: [www-to-apex]
      service: noop@internal

    staging-health:
      rule: "Host(`staging.example.com`) && Path(`/api/health`)"
      entryPoints: [websecure]
      tls: { certResolver: le }
      service: portfolio-staging
      priority: 30
    staging-contact:
      rule: "Host(`staging.example.com`) && Path(`/api/contact`)"
      entryPoints: [websecure]
      tls: { certResolver: le }
      middlewares: [staging-auth, contact-ratelimit]
      service: portfolio-staging
      priority: 20
    staging:
      rule: "Host(`staging.example.com`)"
      entryPoints: [websecure]
      tls: { certResolver: le }
      middlewares: [staging-auth, staging-noindex, retry-connect]
      service: portfolio-staging
      priority: 10
```

**`edge/dynamic/upstream-production.yml`** (**rewritten atomically by `deploy.sh`**; staging has the same shape)

```yaml
http:
  services:
    portfolio-production:
      loadBalancer:
        passHostHeader: true
        servers:
          - url: "http://portfolio-production-blue:3000"   # the ACTIVE slot only
        healthCheck: { path: /api/health, interval: 10s, timeout: 3s }
```

Security headers (Content Security Policy, HSTS, and the rest) are set **by the application** so they are identical everywhere and tested in CI; the proxy adds only the staging `noindex` header. The edge stack, not the app, owns TLS and rate limiting. **Verify in staging** that the configuration loads without warnings and that the rate-limit values behave as intended before relying on them.

### 5.5 Pull-over-SSH access model (least privilege)

CI never receives a shell. Each environment's public key is installed in `~deploy/.ssh/authorized_keys` with restrictions:

```
command="/opt/portfolio/bin/deploy-entrypoint",restrict,no-pty ssh-ed25519 AAAA... ci-production
```

`restrict` disables port, agent, and X11 forwarding in one option. The forced command ignores whatever the client asks for and runs only the entrypoint, which receives the client's requested command in `SSH_ORIGINAL_COMMAND` and **validates it against a strict pattern**:

```bash
#!/usr/bin/env bash
# /opt/portfolio/bin/deploy-entrypoint
set -euo pipefail
source /opt/portfolio/bin/config            # defines IMAGE_REPO (e.g. ghcr.io/<owner>/<repo>)
read -r -a ARGS <<<"${SSH_ORIGINAL_COMMAND:-}"
action="${ARGS[0]:-}"; env_name="${ARGS[1]:-}"; image="${ARGS[2]:-}"

[[ "$env_name" =~ ^(staging|production)$ ]] || { echo "invalid environment" >&2; exit 64; }

case "$action" in
  deploy)
    [[ "$image" =~ ^${IMAGE_REPO//./\\.}@sha256:[a-f0-9]{64}$ ]] \
      || { echo "image must be this repository, pinned by digest" >&2; exit 64; }
    exec /opt/portfolio/bin/deploy.sh "$env_name" "$image" ;;
  rollback)
    exec /opt/portfolio/bin/rollback.sh "$env_name" ;;
  *) echo "unknown action" >&2; exit 64 ;;
esac
```

Each key is tied to **one environment** by installing the staging key's entrypoint arguments check (the staging key's `authorized_keys` line points to a thin wrapper that pins `env_name=staging`; the production key to one that pins `production`). The `infra-sync` key is separate and limited to the `deploy/` directory.

**Residual risk (KI-C4):** membership in the `docker` group is root-equivalent. The forced command, strict validation, per-environment keys, and key-only access reduce the exposure to "a compromised CI key can deploy this repository's own images." Rootless Docker is a stronger option but needs a sysctl change to bind ports 80 and 443 and adds operational complexity; treat it as optional hardening.

### 5.6 Deploy choreography

**Per-environment `compose.yaml`** (both slots always defined; only one runs at steady state):

```yaml
name: portfolio-${ENV_NAME}
x-app: &app
  init: true
  restart: unless-stopped
  env_file: [./app.env]
  environment: { APP_ENV: "${ENV_NAME}" }
  read_only: true
  tmpfs: ["/tmp", "/app/.next/cache:uid=1000,gid=1000"]
  cap_drop: [ALL]
  security_opt: ["no-new-privileges:true"]
  pids_limit: 200
  mem_limit: 384m
  cpus: 0.5
  stop_grace_period: 20s
  networks: [edge]
  logging: { driver: json-file, options: { max-size: "10m", max-file: "5" } }

services:
  app-blue:
    <<: *app
    container_name: portfolio-${ENV_NAME}-blue
    image: ${IMAGE_BLUE:?set by deploy.sh}
  app-green:
    <<: *app
    container_name: portfolio-${ENV_NAME}-green
    image: ${IMAGE_GREEN:?set by deploy.sh}

networks:
  edge: { external: true }
```

**The sequence** (every step has an abort path that leaves the old version serving):

| # | Step | Detail | If it fails |
|---|---|---|---|
| 1 | **Lock** | Take an exclusive lock for the environment so only one deploy runs at a time | Exit "busy"; nothing changed |
| 2 | **Pre-flight** | Disk usage below 85%; Docker responsive; `app.env` present with mode 0600 | Exit; nothing changed |
| 3 | **Pull by digest** | Log in with the ephemeral token, `docker pull <image>@sha256:...`, log out | Exit; nothing changed |
| 4 | **Config check** | `docker run --rm --env-file app.env -e APP_ENV=<env> <image> node scripts/check-env.mjs` validates the **exact** environment against the **new** image's schema | Exit; nothing changed |
| 5 | **Migrate (Phase 7 only)** | Run `hooks/migrate.sh` (§5.7) | Exit; old version still serving; schema unchanged (each migration is transactional where possible) |
| 6 | **Choose slot** | Read `state/active`; the **target** is the other slot (first deploy: blue). Record the new image for the target in `slots.env` (first deploy: seed both slots with the same image so Compose can interpolate) | n/a |
| 7 | **Start target** | `docker compose up -d --no-deps app-<target>` | Stop target, restore `slots.env`, exit; old slot untouched |
| 8 | **Wait for health** | Poll the container's Docker health status (up to `HEALTH_TIMEOUT`, about 90 s) | Capture logs, stop target, restore, exit |
| 9 | **Verify identity** | Fetch `/api/health` from inside the target container and require `X-Release` to equal the image's `org.opencontainers.image.revision` label | Stop target, restore, exit |
| 10 | **Swap** | Write the new upstream file to a temporary name **without the `.yml` extension** in the same directory, then `mv -f` it over `upstream-<env>.yml` (atomic rename). Traefik hot-reloads it; new requests go to the target | Restore the old upstream file, stop target, exit |
| 11 | **Edge verify** | From the host, request the public hostname with `--resolve` to 127.0.0.1 and require the new `X-Release` (retry for a few seconds) | Swap back (§5.8), exit non-zero |
| 12 | **Drain** | Wait `DRAIN_SECONDS` (about 15 s) so in-flight requests on the old slot finish | n/a |
| 13 | **Stop old** | `docker compose stop -t 20 app-<old>`. The container is **kept, not removed**, so it is the instant rollback target | n/a |
| 14 | **Record** | Write `state/active`; append to `releases.log` with timestamp, commit, digest, and previous digest; prune images beyond the last five per environment | n/a |
| 15 | **Unlock and report** | Exit 0; CI proceeds to the external smoke test (§4.5) | n/a |

**Reference implementation** (to be reviewed and exercised in staging during Phase 2; shows the control flow and the atomic swap):

```bash
#!/usr/bin/env bash
# /opt/portfolio/bin/deploy.sh <staging|production> <image@sha256:digest>
set -euo pipefail
ENV_NAME="$1"; IMAGE="$2"
BASE=/opt/portfolio; ENV_DIR="$BASE/$ENV_NAME"; DYN="$BASE/edge/dynamic"
source "$BASE/bin/config"      # DRAIN_SECONDS, HEALTH_TIMEOUT, REGISTRY_USER, HOSTNAME_<ENV>
log() { printf '%s %s\n' "$(date -u +%FT%TZ)" "$*"; }

exec 9>"$ENV_DIR/.deploy.lock"
flock -n 9 || { log "another deploy is running"; exit 75; }

active="$(cat "$ENV_DIR/state/active" 2>/dev/null || echo none)"
case "$active" in
  blue)  target=green; old=blue ;;
  green) target=blue;  old=green ;;
  *)     target=blue;  old=none ;;
esac
COMPOSE=(docker compose -p "portfolio-$ENV_NAME" -f "$ENV_DIR/compose.yaml" --env-file "$ENV_DIR/slots.env")

write_upstream() {   # $1 = slot name; atomic replace
  local tmp="$DYN/.tmp.$ENV_NAME.$$"
  cat >"$tmp" <<EOF
http:
  services:
    portfolio-$ENV_NAME:
      loadBalancer:
        passHostHeader: true
        servers:
          - url: "http://portfolio-$ENV_NAME-$1:3000"
        healthCheck: { path: /api/health, interval: 10s, timeout: 3s }
EOF
  mv -f "$tmp" "$DYN/upstream-$ENV_NAME.yml"
}
release_of() { docker exec "$1" node -e \
  "fetch('http://127.0.0.1:3000/api/health').then(r=>console.log(r.headers.get('x-release')))"; }
wait_healthy() {
  for _ in $(seq 1 "$HEALTH_TIMEOUT"); do
    [ "$(docker inspect -f '{{.State.Health.Status}}' "$1" 2>/dev/null)" = healthy ] && return 0
    sleep 1
  done; return 1
}
fail_before_swap() {
  log "ABORT: $1 (old version still serving)"
  "${COMPOSE[@]}" stop -t 5 "app-$target" || true
  [ -f "$ENV_DIR/slots.env.prev" ] && mv -f "$ENV_DIR/slots.env.prev" "$ENV_DIR/slots.env"
  exit 1
}

# 1-4: pre-flight, pull, config check
used=$(df --output=pcent "$BASE" | tail -1 | tr -dc 0-9); [ "$used" -lt 85 ] || { log "disk full"; exit 70; }
IFS= read -r -t 5 REG_TOKEN || REG_TOKEN=""
if [ -n "$REG_TOKEN" ]; then
  printf '%s' "$REG_TOKEN" | docker login ghcr.io -u "$REGISTRY_USER" --password-stdin >/dev/null
  trap 'docker logout ghcr.io >/dev/null 2>&1 || true' EXIT
fi
docker pull "$IMAGE" >/dev/null
docker run --rm --env-file "$ENV_DIR/app.env" -e APP_ENV="$ENV_NAME" "$IMAGE" node scripts/check-env.mjs

# 5: migrations (Phase 7 only)
[ -x "$ENV_DIR/hooks/migrate.sh" ] && "$ENV_DIR/hooks/migrate.sh" "$IMAGE"

# 6-9: start target, wait, verify
cp -f "$ENV_DIR/slots.env" "$ENV_DIR/slots.env.prev" 2>/dev/null || true
{ echo "ENV_NAME=$ENV_NAME"
  [ "$target" = blue ]  && echo "IMAGE_BLUE=$IMAGE"  || grep '^IMAGE_BLUE='  "$ENV_DIR/slots.env.prev" || echo "IMAGE_BLUE=$IMAGE"
  [ "$target" = green ] && echo "IMAGE_GREEN=$IMAGE" || grep '^IMAGE_GREEN=' "$ENV_DIR/slots.env.prev" || echo "IMAGE_GREEN=$IMAGE"
} >"$ENV_DIR/slots.env"
"${COMPOSE[@]}" up -d --no-deps "app-$target" || fail_before_swap "start failed"
cname="portfolio-$ENV_NAME-$target"
wait_healthy "$cname" || { docker logs --tail 50 "$cname" || true; fail_before_swap "unhealthy"; }
want="$(docker image inspect -f '{{index .Config.Labels "org.opencontainers.image.revision"}}' "$IMAGE")"
[ "$(release_of "$cname")" = "$want" ] || fail_before_swap "release mismatch"

# 10-11: atomic swap, then verify through the edge
write_upstream "$target"
host="$(grep "^HOSTNAME_${ENV_NAME^^}=" "$BASE/bin/config" | cut -d= -f2)"
ok=0
for _ in $(seq 1 20); do
  got="$(curl -fsS -o /dev/null -D - --resolve "$host:443:127.0.0.1" "https://$host/api/health" \
         | tr -d '\r' | awk -F': ' 'tolower($1)=="x-release"{print $2}')"
  [ "$got" = "$want" ] && { ok=1; break; }; sleep 1
done
if [ "$ok" -ne 1 ]; then
  [ "$old" != none ] && write_upstream "$old"
  fail_before_swap "edge did not serve the new release"
fi

# 12-14: drain, stop old (kept for rollback), record
sleep "$DRAIN_SECONDS"
[ "$old" != none ] && "${COMPOSE[@]}" stop -t 20 "app-$old"
echo "$target" >"$ENV_DIR/state/active"
printf '%s %s %s\n' "$(date -u +%FT%TZ)" "$want" "$IMAGE" >>"$ENV_DIR/releases.log"
log "deployed $want to $ENV_NAME on slot $target"
```

### 5.7 Migrations (Phase 7 only; skipped entirely while `FEATURE_DB=false`)

Migrations **never run at application startup** (`SYSTEM_DESIGN.md` §5.5). They run as a one-off container from the image's `migrate` stage, before the slot swap, using a credential the runtime never has.

| Step | Detail |
|---|---|
| Credential | `migrate.env` holds the `migrator` role's connection string (mode 0600), read only by `hooks/migrate.sh` |
| Backup first | When migrations are pending, take a logical backup to off-host storage and verify it is non-empty before continuing |
| Run | One-off container from the `migrate` target with the new image's migrations; the tool takes a database-level lock so two runs cannot overlap |
| Abort rule | Any failure aborts the deploy **before** the swap; the previous version keeps serving the unchanged (or fully rolled-back, where DDL is transactional) schema |

**Zero-downtime migration policy (expand and contract).** During a swap both versions briefly run, so the schema must work for the old and new code at the same time.

| Release | Allowed |
|---|---|
| N (expand) | Add tables, add **nullable** columns, add indexes (concurrently), add constraints as not-yet-validated; old code ignores them |
| N+1 (use) | New code reads and writes the new structures; backfill in small batches; validate constraints |
| N+2 (contract) | Only after N+1 has been stable and the rollback window has passed: drop old columns or tables, enforce `NOT NULL` |
| Never in one release | Rename-in-place, type changes that rewrite large tables, and drops of anything the previous version still uses |

Database rollback is **forward-only**: if a release must be reversed, the previous application version is redeployed (it remains compatible by the policy above). Restoring from backup is the last resort and is rehearsed (§6, Phase 6).

### 5.8 Rollback

| Situation | Action | Time to recover |
|---|---|---|
| Smoke test fails after a deploy | CI calls `rollback <env>` automatically | Seconds |
| A problem is noticed later | Run the `rollback.yml` workflow for the environment | Seconds, while the previous slot's container still exists |
| The previous slot is gone or too old | Deploy a chosen earlier **digest** through the normal deploy path | Minutes |
| Bad migration | Redeploy the previous app version (compatible by policy); restore from backup only as a last resort | Minutes to hours |

`rollback.sh` mirrors the deploy: start the previous slot (its image is still recorded in `slots.env`), wait for health, verify identity, atomically rewrite the upstream file to it, drain, stop the faulty slot, and record the event in `releases.log`.

### 5.9 What "zero-downtime" does and does not cover

**Covered:** application releases, configuration changes that need a restart, and rollbacks, with no dropped requests under normal conditions.
**Not covered:** host reboots (kernel updates), edge proxy restarts, VPS or network outages, DNS and certificate failures, and changes to the edge configuration that fail to load. These cause brief or total downtime on a single host (KI-C1).

---

## 6. Sequenced CI/CD Roadmap

Maps to the backlog in `TECHNICAL_PLAN.md` §6 (Phase 0.3, 5.1 to 5.4, 6.1 to 6.3). Each phase ends with an exit gate that must pass before the next begins.

| Phase | Goal | Work items | Exit criteria |
|---|---|---|---|
| **P0: Repository hygiene** | Safe foundations | Branch protection; CODEOWNERS; Dependabot; secret scanning and push protection; Actions policy and SHA pinning; `.nvmrc`; lockfile policy | A direct push to `main` is rejected; a deliberately leaked fake secret is caught |
| **P1: CI quality gates** | Every change is verified | `ci.yml` with `verify`, `security`, `contrast-check`, `api-docs-check`; later `e2e`, `lighthouse`, `headers-check` as the app gains screens | Required checks block a failing pull request; a planted boundary violation fails |
| **P2: Containerization** | One deployable artifact | Dockerfile (§2.2), `.dockerignore`, local `compose.yaml`, `check-env.mjs`, `RELEASE_SHA` header on `/api/health`, hardening verified locally; image scan in CI | `prod-like` profile runs read-only with all capabilities dropped; image runs as non-root; scan passes |
| **P3: Registry and staging host** | A place to deploy | GHCR publishing from `release.yml`; host bootstrap (§5.2); edge stack (§5.4); staging DNS and certificate; SSH keys with forced command (§5.5) | Staging serves over valid HTTPS behind basic auth; the CI key cannot open a shell (tested) |
| **P4: Automated staging deploys** | Merge to `main` deploys staging | `deploy.sh` and `rollback.sh` implemented and reviewed; `smoke.sh`; `deploy-staging` and `smoke-staging` jobs; **fault drills**: bad image, failing health check, failed edge verification | Three consecutive clean deploys; each drill leaves the old version serving; a graceful-shutdown test under load shows no failed requests |
| **P5: Gated production** | Safe releases | `production` environment with required reviewer; production host config and DNS cutover; `deploy-production`; `smoke-production`; auto-rollback; `rollback.yml` | A full release and a deliberate rollback are performed and timed; the site stays up throughout |
| **P6: Hardening and operations** | Keep it healthy | SBOM and provenance; weekly `scheduled.yml`; uptime and disk and certificate alerts; secret rotation drill (rule M-C8); **restore drill** (rebuild the host from bootstrap plus a deploy); drift check; load test to tune limits | Host rebuilt from scratch in the target time; rotation completed without downtime |
| **P7 (optional): Migration pipeline** | Only if Phase 7 of the app is adopted | `migrate` stage, `hooks/migrate.sh`, backup step, off-host backup storage, expand and contract review checklist, database restore drill | A test migration applies before the swap; a failing migration aborts the deploy cleanly |

---

## 7. Known Issues and Maintenance Rules

### 7.1 Known issues

| ID | Issue | Impact | Mitigation or decision |
|---|---|---|---|
| **KI-C1** | **Single VPS is a single point of failure.** Host reboots, provider outages, or a failed edge reload cause downtime; zero-downtime applies only to app releases. | Occasional minutes of downtime | Acceptable for a portfolio; schedule reboots in quiet hours; external uptime alerts; documented rebuild path (Profile A is stateless). A second host or Target A is the upgrade path. |
| **KI-C2** | Staging shares the host with production. | A runaway staging container or a bad edge change can affect production | Resource limits on every container; move staging to its own host when it matters. |
| **KI-C3** | **Version skew during and after a swap:** a visitor holding a page from the old release may request hashed assets that only the new release has. | A rare failed route chunk load for people mid-visit | Assets are content-hashed and immutable, the drain window is short, and the framework falls back to a full page load on chunk failure. Accepted; revisit only if errors appear. |
| **KI-C4** | The `deploy` user is in the `docker` group, which is root-equivalent. | A compromised key could run arbitrary containers if the forced command were bypassed | Forced command with strict validation; per-environment keys; digest-only deploys restricted to this repository's images; key-only SSH with intrusion banning; rootless Docker as optional hardening. |
| **KI-C5** | The edge's JSON access log contains visitor IP addresses. | Personal data in logs, in tension with the application's "no personal data in logs" rule | Request headers are dropped; rotation caps retention to about 50 MB; disclose in the privacy note (ties to Q8) and consider shortening retention. |
| **KI-C6** | Passing `GITHUB_TOKEN` for the registry pull and the exact registry username behavior must be **verified** against current GitHub documentation and package settings. | A deploy could fail to pull | Test in P3; fallback is a dedicated read-only pull credential stored on the host (a long-lived secret, so rotate it per M-C8). |
| **KI-C7** | Traefik behaviors relied on here (hot reload of an atomically renamed file in a watched directory, `rateLimit` semantics, `healthCheck` on a single server) are version-specific. | A subtly wrong rate limit or reload | Pin the Traefik version; verify each behavior in the P4 drills; keep the rate-limit test in `smoke.sh`. |
| **KI-C8** | `SIGTERM` handling of the framework's standalone server must be confirmed. | Dropped requests during stop | Graceful-shutdown test in P4; if needed, add a small wrapper script that handles the signal and closes the server. |
| **KI-C9** | Per-environment images (C3) mean staging does not test the **exact bytes** that run in production. | A configuration-only difference could slip through | Identical commit, lockfile, base image, and Dockerfile; only public build values differ; production smoke tests are read-only checks of the live artifact. |
| **KI-C10** | Disk can fill with images, logs, or caches. | The host stops accepting deploys or crashes | Log rotation, pruning to the last five images per environment, pre-flight disk check at 85%, alert at 80%. |
| **KI-C11** | Let's Encrypt has rate limits, and `acme.json` loss forces reissuing certificates. | Certificate failure after repeated rebuilds | Persist the volume, back it up, and avoid recreating the edge stack unnecessarily; use the provider's staging endpoint when testing resolver changes. |
| **KI-C12** | GitHub-hosted runner IPs are too broad to allow-list for SSH. | SSH is internet-reachable | Key-only, forced command, ban service, no shell for CI keys; alert on authentication failures. |
| **KI-C13** | Approval by a sole maintainer is a pause, not an independent control. | Reduced assurance | Still valuable as a deliberate checkpoint plus required status checks; add a second reviewer if one becomes available. |

### 7.2 Maintenance rules

| ID | Rule | Enforcement |
|---|---|---|
| **M-C1** | Deployments reference images by **digest**, never by mutable tag. | The entrypoint rejects anything else |
| **M-C2** | No secret ever appears in the repository, workflow files, build arguments, image layers, or logs. | Secret scanning; `docker history` check in CI; log redaction tests |
| **M-C3** | Pin base images and the proxy by digest and review updates through pull requests; rebuild at least weekly. | Dependabot; scheduled rebuild |
| **M-C4** | Every action is pinned to a full commit SHA and updated via reviewed pull requests. | Actions policy; Dependabot |
| **M-C5** | Host configuration changes go through `deploy/` in Git and the `infra-sync` workflow; manual host edits are limited to env files. | Weekly drift check |
| **M-C6** | Every deploy and rollback appends to `releases.log` with commit and digest. | Script; reviewed during drills |
| **M-C7** | Deploys never overlap and are never cancelled midway. | Host lock; workflow `concurrency` with no cancellation |
| **M-C8** | **Secret rotation:** rotate mail and bot-check secrets every 90 days (see `API.md` M-8) and SSH deploy keys at least yearly; rotate immediately on suspicion. For SSH: add the new public key, update the GitHub Environment secret, verify a deploy, then remove the old key. | Calendar reminders; drill in P6 |
| **M-C9** | A change to the Dockerfile, edge configuration, deploy scripts, or migrations requires review by `CODEOWNERS` and a staging deploy before production. | Branch protection |
| **M-C10** | Migrations follow the expand and contract policy; destructive steps need a separate release after the rollback window. | Review checklist in the pull request template |
| **M-C11** | The smoke test is updated whenever a route, header, or redirect rule changes. | `api-docs-check`; review |
| **M-C12** | Fault drills (bad image, failing health, failed edge verification, graceful shutdown, host rebuild, restore) are repeated after any change to the deploy scripts and at least twice a year. | Calendar; checklist |
| **M-C13** | This document, `API.md`, and `.env.example` are updated together when an environment variable or route changes. | `api-docs-check` |

### 7.3 Change log

| Date | Version | Change |
|---|---|---|
| 28 Nov 2026 | 1.0 | Initial CI/CD roadmap: Twelve-Factor checklist, container strategy, environment matrix, GitHub Actions requirements, VPS choreography, refinements C1 to C5 |

---

## 8. Open Items

These add to the open questions in the earlier documents.

| ID | Question | Default assumed | Status |
|---|---|---|---|
| **O1** | Launch on **Vercel** (Target A) and add the VPS later, or go to the **VPS** (Target B) from the start? | Container built either way; decide before P3 | **Answered:** Vercel first |
| **O2** | VPS provider, region, and size? | One small instance (1 vCPU and 1 to 2 GB RAM), region near most recruiters | Deferred (no VPS) |
| **O3** | DNS provider and registrar, and willingness to put a CDN or proxy (for example Cloudflare's) in front later? | Direct DNS to the VPS at first | Deferred; no custom domain yet |
| **O4** | Staging on the same host (cheaper) or a separate host (safer)? | Same host, separate subdomain | Not applicable |
| **O5** | Container registry: GitHub Container Registry or another? | GitHub Container Registry | Not applicable (no container registry) |
| **O6** | Where should off-host backups live (needed for env files now, and the database in Phase 7)? | An encrypted bucket or storage you control; undecided | Deferred (no database; env files are not stored on a host) |
| **O7** | Who receives alerts (uptime, disk, certificate, failed deploys) and by which channel? | Your email | Open: no alerting yet |
| **O8** | Should the privacy note mention that the edge keeps short-lived access logs with IP addresses (KI-C5)? Ties to Q8. | Yes, one sentence | Not applicable (no edge proxy logs); Vercel's own logs apply |
| **O9** | Is a required reviewer for production acceptable when you are the only maintainer (KI-C13), or do you want a second reviewer? | Self-approval as a deliberate pause | Not applicable (no gated production deploy) |
| **O10** | Do you want automatic weekly redeploys to pick up base-image patches, or manual redeploys? | Automatic to staging, approval for production | Not applicable |

---

## 9. Document Set Index

| # | Document | Answers |
|---|---|---|
| 0 | `REQUIREMENTS.md` | What the product is and why |
| 1 | `TECHNICAL_PLAN.md` | How it is structured and in what order it is built |
| 2 | `SYSTEM_DESIGN.md` | Business workflow, data schema, rules, security and consistency |
| 3 | `SCREEN_FLOWS.md` | Every screen and flow |
| 4 | `design_guidelines.md` | Tokens, layout, components, accessibility |
| 5 | `API.md` | Endpoints, environment variables, side-effect checklists |
| 6 | `CI_CD_ROADMAP.md` (this file) | How it is built, shipped, and operated |

**Recommended next move:** answer the highest-leverage open questions in order: **Q1, Q2, Q3, Q5, Q12** (`SYSTEM_DESIGN.md`), then **O1 and O2** (this file). Then start Phase 0 of `TECHNICAL_PLAN.md` together with P0 to P2 here.
