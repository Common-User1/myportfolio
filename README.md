# Michael John Felices: portfolio

A fast, accessible, file-based portfolio built with Next.js, TypeScript, and Tailwind. No database; the only
runtime feature is a contact form that emails the owner and stores nothing.

Specs live in [`docs/`](docs/) (start with [`docs/DECISIONS_AND_CORRECTIONS.md`](docs/DECISIONS_AND_CORRECTIONS.md)).

## Run it

```bash
npm install
npm run dev            # http://localhost:3000
```

Local defaults need no configuration: the contact form prints messages to the terminal (`console` mailer)
and skips the bot check (`noop` verifier). Copy `.env.example` to `.env.local` to change anything.

| Command | What it does |
|---|---|
| `npm run check` | Content validation, lint, type check, and tests (run before every commit) |
| `npm run validate:content` | Validates `content/` and `public/` (also run in CI and before every build you ship) |
| `npm test` | Unit tests |
| `npm run build` / `npm start` | Production build and server |

## Add or edit a project

1. Create `content/projects/<slug>.mdx` (the filename is the URL: `/projects/<slug>`).
2. Add a cover image under `public/projects/<slug>/` and reference it in the frontmatter **with alt text**.
3. Set `status: published` and `publishedAt`. Use `featured: true` plus `order: 1..3` to show it on the Home page.
4. Run `npm run validate:content`. It names the file and field of anything wrong.
5. Renamed a published project? Add the old path to `content/data/redirects.yaml` so shared links keep working.

Drafts (`status: draft`) are never rendered, listed, or put in the sitemap.

## Placeholders to replace before launch

Search the repo for `TODO(Michael)`:

- `content/data/profile.yaml`: headline, bio, public email.
- `content/projects/grade-checker.mdx`: your role, and the Problem section in your own words.
- `content/data/education.yaml` and `experience.yaml`: add yours (empty sections are hidden).
- `public/resume.pdf` plus `resumeUpdatedAt` in `profile.yaml` (the résumé links appear automatically once the file exists).

`npm run validate:content` prints a warning for each one still open.

## Deploy on Vercel

Set these per Vercel environment (the app refuses to start in `staging` or `production` without real adapters):

| Variable | Production | Preview |
|---|---|---|
| `APP_ENV` | `production` | `staging` (adds `noindex`) |
| `SITE_URL` | `https://<your-domain>` (no trailing slash) | An `https` URL (the production URL is fine) |
| `MAILER_DRIVER` | `resend` | `resend` |
| `SPAM_VERIFIER` | `turnstile` | `turnstile` (use Cloudflare's test keys) |
| `RESEND_API_KEY`, `CONTACT_TO_EMAIL`, `CONTACT_FROM_EMAIL` | real values (send-only key; verified domain) | test inbox |
| `TURNSTILE_SECRET_KEY`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | real keys | test keys |

`SITE_URL` and `NEXT_PUBLIC_*` are read at **build** time, so changing them needs a redeploy.
Configure rate limiting for `/api/contact` in Vercel's firewall (the code deliberately does not do it in memory).

## Layout

```
content/            Your content: projects (MDX) and data (YAML). The source of truth.
src/domain/         Pure schemas and rules. No framework, no I/O.
src/server/         Use cases, ports, adapters, and the one composition root (container.ts).
src/app/            Routes and the single API route (api/contact).
src/components/     UI. Receives data as props; never imports server code.
src/styles/         Design tokens (colors, type, spacing, radius, shadow, motion).
tests/              Unit tests.
```

Layer boundaries are enforced by lint (`eslint.config.mjs`): the domain imports nothing, application code never
imports adapters, and components never import server code.
