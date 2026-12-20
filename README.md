# Michael John Felices: portfolio

Live site: **https://michaeljohnfelices.vercel.app**

A fast, accessible, file-based portfolio built with Next.js, TypeScript, and Tailwind, in a dark-first design (light theme available). There is no database. The only runtime feature is a contact form that emails the owner and stores nothing.

| | |
|---|---|
| Hosting | Vercel (free plan); every push to `main` deploys, every pull request gets a preview |
| Content | MDX and YAML files in `content/`, validated before every deploy |
| Contact | Resend for email, Cloudflare Turnstile for bot protection |
| Checks | Content validation, lint (with layer boundaries), type check, 63 tests, build, and a dependency audit |
| Docs | [`docs/`](docs/README.md): requirements, plan, design, API, and CI/CD |

## Run it locally

```bash
npm install
npm run dev            # http://localhost:3000
```

Local defaults need no configuration: the contact form prints messages to the terminal (the `console` mailer) and skips the bot check (the `noop` verifier). Copy `.env.example` to `.env.local` to change anything.

| Command | What it does |
|---|---|
| `npm run check` | Content validation, lint, type check, and tests. Run it before every commit. |
| `npm run validate:content` | Validates `content/` and `public/`, and compiles every project's MDX |
| `npm test` | Unit tests |
| `npm run build` / `npm start` | Production build and server |

## Edit the content

| To change | Edit |
|---|---|
| Hero text (`tagline`, `taglineHighlight`, `intro`, `availability`, `roles`), portrait (`photo`), clock (`timezone`, `location`), headline, bio, email, links | `content/data/profile.yaml` |
| Skills, experience, education | `content/data/skills.yaml`, `experience.yaml`, `education.yaml` (empty sections are hidden) |
| Résumé | Replace `public/resume.pdf` **and** update `resumeUpdatedAt` in `profile.yaml` |
| A project | `content/projects/<slug>.mdx` |

**Add a project**

1. Create `content/projects/<slug>.mdx`. The filename is the URL (`/projects/<slug>`).
2. Add a cover image under `public/projects/<slug>/` and reference it in the frontmatter with alt text.
3. Set `status: published` and `publishedAt`. Use `featured: true` with `order: 1`, `2`, or `3` to show it on the Home page.
4. Run `npm run validate:content`. It names the file and field of anything wrong.
5. If you rename a published project, add the old path to `content/data/redirects.yaml` so shared links keep working.

Projects with `status: draft` are never shown, listed, or put in the sitemap.

## Deploy (Vercel)

Set these in Vercel under **Settings, Environment Variables**. The app refuses to start in `staging` or `production` without real adapters.

| Variable | Production | Preview |
|---|---|---|
| `APP_ENV` | `production` | `staging` (adds `noindex`) |
| `SITE_URL` | `https://michaeljohnfelices.vercel.app` (no trailing slash) | an `https` URL |
| `MAILER_DRIVER` | `resend` | `resend` |
| `SPAM_VERIFIER` | `turnstile` | `turnstile` |
| `RESEND_API_KEY` | your send-only key | same key |
| `CONTACT_TO_EMAIL` | the email of your Resend account | same |
| `CONTACT_FROM_EMAIL` | `onboarding@resend.dev` until a domain is verified | same |
| `TURNSTILE_SECRET_KEY` | your real secret | Cloudflare's public test secret |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | your real site key | Cloudflare's public test site key |

Notes:

- `SITE_URL` and `NEXT_PUBLIC_*` are read at **build** time, so change them and redeploy.
- The Resend test sender delivers only to your own Resend account email. To receive mail at another address or look more professional, verify a domain in Resend and change `CONTACT_FROM_EMAIL`.
- Never paste a key into a chat, a screenshot, or a commit. If one leaks, replace it.
- Configure rate limiting for `/api/contact` in the Vercel Firewall if your plan offers it.

## Project layout

```
content/       Your content: projects (MDX) and data (YAML). The source of truth.
public/        Résumé, cover images, and a tiny theme script.
src/domain/    Pure schemas and rules. No framework, no I/O.
src/server/    Use cases, ports, adapters, and the one composition root (container.ts).
src/app/       Routes, the contact API, favicon, and share image.
src/components Presentation. Receives data as props; never imports server code.
src/styles/    Design tokens: colors, type, spacing, radius, shadow, motion.
scripts/       Content validator.
tests/         Unit tests.
docs/          Specifications and the decision log.
```

Layer boundaries are enforced by lint (`eslint.config.mjs`): the domain imports nothing, application code never imports adapters, and components never import server code.

## Contributing to your own repo

- Make small commits, one concern each, with a message like `docs(api): align file paths` or `feat(contact): ...`.
- Run `npm run check` first. Keep `.env` files out of Git.
- When a decision changes, add a line to [`docs/DECISIONS_AND_CORRECTIONS.md`](docs/DECISIONS_AND_CORRECTIONS.md) and update the document it affects in the same commit.
- Merge Dependabot pull requests one at a time and check the live site after each.

## Known limitations

See [`docs/DECISIONS_AND_CORRECTIONS.md`](docs/DECISIONS_AND_CORRECTIONS.md) §5. The main ones: the CSP still allows inline scripts, the email sender is Resend's test address, no rate limit is configured, and there are no automated accessibility or Lighthouse checks yet.

## License

No license file yet. Add one if you want others to reuse the code.
