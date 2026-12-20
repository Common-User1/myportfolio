# DECISIONS_AND_CORRECTIONS.md: Decision log

**Last reviewed:** 8 Dec 2026. **Applies to:** every document in this folder and the repository itself.
This file records what was decided, why, where the repository deliberately differs from the original plan, and what is still limited. **Where it disagrees with another document, this file wins.**

## 1. Decisions

| Date | ID | Decision | Effect |
|---|---|---|---|
| 29 Nov 2026 | Q1 | No database; content lives in Git | Profile A in `SYSTEM_DESIGN.md`. The relational schema and the guestbook and view counters are **deferred**. |
| 29 Nov 2026 | Q2 | Contact messages are emailed only, never stored | Nothing is persisted; the privacy page says so. |
| 29 Nov 2026 | Q3 | No NDA or private projects | No access-gated pages. |
| 29 Nov 2026 | Q5 | **One** project at launch: Grade Checker. Slots two and three are reserved, with no placeholder cards. | Home shows what exists; the primary Home action links straight to the project while only one exists. |
| 29 Nov 2026 | Branding | Use the full name, Michael John Felices, in metadata and branding | Used in titles, the share image, and structured data. |
| 29 Nov 2026 | O1 | Deploy on Vercel first; the VPS path is deferred | `CI_CD_ROADMAP.md` §5 is reference only. |
| 30 Nov 2026 | Q12 | No custom domain for now; use the free `michaeljohnfelices.vercel.app` | `michaeljohnfelices.com` appeared available but was not bought. Revisit when budget allows. |
| 30 Nov 2026 | Email | Use Resend's test sender (`onboarding@resend.dev`) until a domain is verified | Messages reach only the owner's Resend account email. See §5. |
| 30 Nov 2026 | Preview | Vercel Preview deployments use Cloudflare's public test keys and `APP_ENV=staging` | Previews are `noindex` and never use the real bot-check secret. |
| 30 Nov 2026 | Launch | The site went live on Vercel | Contact form tested end to end. |
| 30 Nov 2026 | Deps | Ignore automatic major upgrades of TypeScript and `@types/node` | Recorded in `.github/dependabot.yml`. |
| 1 Dec 2026 | Brand | Add a favicon and a generated share image | `src/app/icon.svg`, `favicon.ico`, `apple-icon.png`, `opengraph-image.tsx`, `twitter-image.tsx`. |
| 4 Dec 2026 | Design | **Full redesign** to a dark-first product style ("Midnight") with an "at a glance" card from the "Graphite and Mint" mockup | New tokens, Geist and Geist Mono instead of Inter, an indigo accent, new Home, project, About, and Contact layouts. Chosen from three real mockups. |
| 4 Dec 2026 | Theme | **Dark is the default for everyone**; the toggle switches between dark and light and the system preference is not followed | Only an explicit "light" choice is stored. |
| 4 Dec 2026 | Content | Hero fields added to `profile.yaml`: `tagline`, `taglineHighlight`, `intro`, and `availability` | The long `bio` stays on About; the hero uses the short `intro`. |
| 4 Dec 2026 | Layout | The Home showcase adapts to one, two, or three projects, and previews appear only when a project has a cover | No placeholder images or cards. |
| 8 Dec 2026 | Interactive | Eight interactive features, in two pull requests: first the portrait, typing roles, quick look on cards, scroll reveal, and live clock; second the terminal, floating 3D objects, and the loading animation | Interaction rules in `REQUIREMENTS.md` §3.1 apply to all of them. |
| 8 Dec 2026 | 3D | Floating 3D objects will be done with CSS 3D, not WebGL | Light and free of new libraries. |
| 8 Dec 2026 | Clock | The clock shows Philippine time and how it compares with the visitor's own time | Helps recruiters abroad. Needs `timezone` (and `location` for the place name) in `profile.yaml`. |
| 8 Dec 2026 | Cards | Project cards open extra facts through a "Quick look" button, not on hover alone | Works with keyboard, touch, and screen readers. Optional `highlights` in a project's frontmatter. |

## 2. Lessons recorded

| Lesson | Where it is now captured |
|---|---|
| A CSS rule that hides a component on one breakpoint must out-rank the component's base class, or the base class wins by source order. This showed the mobile Menu button on desktop until it was fixed. | `design_guidelines.md` §4.2 checklist |
| An HTML comment in MDX does not compile and broke the production build. The content validator did not catch it. | The validator now compiles every MDX file |
| The framework only logs an error when the startup hook throws and keeps serving. | `src/instrumentation-node.ts` exits the process on a bad configuration |
| Revealed secrets must never appear in screenshots or chats. If one does, replace it. | `API.md` §1.6 |
| Bot-check tokens are single use, so validate the payload before verifying the token. | `API.md` §3.1 |
| A hiding rule can lose to a component class with higher specificity (the hero preview stayed visible on phones until it was fixed), and a grid track can be widened by its content unless its items have `min-width: 0`. An automated overflow check at 320, 390, 768, 1024, and 1280 pixels caught both. | `design_guidelines.md` §4.2 and §4.5 |
| A blurred, oversized glow box widened the page by 20 px at 1024 pixels wide. A box-shadow glow does not affect scrollable width. | `design_guidelines.md` §3.8 |
| A helper exported from a `"use client"` file cannot be called from a server component (the share image needed `initials`), so shared helpers live in `src/lib`. | `src/lib/initials.ts` |

## 3. Deliberate differences between the repository and the original plan

| The plan said | The repository does | Why |
|---|---|---|
| CSP with no inline scripts | `script-src` and `style-src` allow `'unsafe-inline'`, plus the Turnstile origin | The framework injects small inline scripts; per-request nonces would force every page to render dynamically. Tighten to hashes later. |
| Tailwind consumes the tokens | Tailwind is imported and used for layout utilities; component styling uses token-based classes in `globals.css` | Simpler and fully token-pure |
| Follow the visitor's system theme | Dark for everyone, with a light option | A deliberate brand choice: the site is designed dark-first |
| Inter | Geist and Geist Mono | Part of the redesign |
| pnpm | npm with a committed `package-lock.json` | Fewer moving parts |
| dependency-cruiser | ESLint `no-restricted-imports` per layer | Same enforcement, one tool fewer |
| Separate use-case files for reads | `content-queries.ts` groups the read-side queries | Same responsibility, fewer files |
| `scripts/validate-content.ts` | `scripts/validate-content.mts` | It must be an ES module to compile MDX |
| Build fails if the résumé is missing | The résumé links are hidden until `public/resume.pdf` exists | Matches "never show a link without a file" |
| `FEATURE_DB` and database variables | Omitted | Database deferred |
| `env.public.ts` | Omitted; the one public variable is read directly in the contact page | Only one public variable exists |
| A manifest and a per-route `og/` folder | Not built; the share image is generated by `opengraph-image.tsx` | Not needed at launch |
| Inter with all subsets | Inter, Latin subset only, self-hosted | Smaller; other scripts fall back to the system font |
| Home action always opens `/projects` | Opens the project directly while exactly one project is published | One fewer click |

## 4. Corrections applied to the documents on 1 Dec 2026

| Document | What was corrected |
|---|---|
| `TECHNICAL_PLAN.md` | Real directory tree; npm instead of pnpm; ESLint boundaries instead of dependency-cruiser; backlog status; launch scope of one project |
| `SYSTEM_DESIGN.md` | Answered questions marked; launch profile stated |
| `SCREEN_FLOWS.md` | Single-project Home behavior; open items marked as applied |
| `design_guidelines.md` | The token code block now matches `tokens.css`; the cascade lesson added |
| `API.md` | Real file names; `APP_ENV` rules (not `NODE_ENV`); deferred routes and variables labelled; validator filename |
| `CI_CD_ROADMAP.md` | Vercel path marked current and the VPS path marked reference; npm in the Dockerfile; phase status |
| `REQUIREMENTS.md` | Added to the repository (it previously existed only as a separate document) and brought up to date |

**4 Dec 2026 (redesign):** `design_guidelines.md` (new tokens, palette with recomputed contrast, Geist, radii, shadows, header, and a new §3.7 of page-level components), `SCREEN_FLOWS.md` (Home layout and theme control), `REQUIREMENTS.md` (FR-7 and the style direction), `TECHNICAL_PLAN.md` (directory tree and test count).

## 5. Known limitations and open items

| ID | Limitation | Plan |
|---|---|---|
| L1 | The CSP allows inline scripts and styles (§3) | Move to hashes or nonces |
| L2 | The Resend test sender delivers only to the owner's Resend account email, is meant for testing, and mail may land in spam. The direct email stays visible as the fallback. | Verify a domain in Resend and change `CONTACT_FROM_EMAIL` |
| L3 | No rate limit on `/api/contact` is configured; Turnstile is the only guard | Check the Vercel Firewall for a rule on this route |
| L4 | No automated accessibility, end-to-end, or Lighthouse checks yet | Add them to CI (`CI_CD_ROADMAP.md` §4) |
| L5 | Actions are referenced by version tag, not by commit SHA | Pin SHAs; Dependabot will update them |
| L6 | Branch protection and secret-scanning push protection may not be enabled | Turn on in repository settings |
| L7 | `X-Release` shows `dev` on Vercel because `RELEASE_SHA` is not set | Map it from `VERCEL_GIT_COMMIT_SHA` if wanted |
| L8 | `SITE_URL` and `NEXT_PUBLIC_*` are read at build time | Redeploy after changing them |
| L9 | Preview deployments send real emails to the owner when the contact form is used | Accept, or use `MAILER_DRIVER=console` where allowed |
| L10 | Four Dependabot pull requests remain open (GitHub Actions v7 and the test and lint tools) | Merge one at a time, checking the site after each |
| L11 | One project is published; the multi-project layouts are tested with fixtures, not on the live site | Add projects 2 and 3 |
| L12 | No custom domain | See Q12 above |
| L13 | Projects 2 and 3 are not on the site yet. The Home bento layout was tested with sample projects, but the previews need real screenshots. | Write the case studies and add screenshots |
| L14 | The browser checks run during the redesign (axe accessibility scan in both themes, horizontal-overflow check at five widths, and a script for the theme toggle, mobile menu, skip link, and contact form) are not in the repository or CI | Port them to Playwright and add them to CI |
| L16 | The portrait file is not on the site yet; the portrait component and its hero layout were tested with a stand-in image. | Add `public/profile/photo.jpg` and the `photo` block to `profile.yaml`, then check the crop |
| L17 | Showing `location` and `timezone` makes the country public. | Remove those two lines from `profile.yaml` if you prefer not to show it |
| L15 | The hero preview and the first project card show the same screenshot on tablet and desktop | Accepted; revisit when each project has more than one screenshot |

## 6. How changes are made

- Small commits, one concern each, with a message in the form `type(scope): summary` (for example `docs(api): align file paths`). Common types: `feat`, `fix`, `docs`, `chore`, `test`, `refactor`.
- Run `npm run check` before every commit. It runs content validation, lint, the type check, and the tests.
- Never commit `.env` files or keys. `.env.example` holds names only.
- Change code and its document together. Record a changed decision here first.
