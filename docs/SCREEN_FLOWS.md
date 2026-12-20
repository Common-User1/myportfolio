# SCREEN_FLOWS.md

**Project:** Personal Portfolio (internship and job applications)
**Status:** v1.3, reviewed 8 Dec 2026. All screens in §1 are built except the optional guestbook (S11, deferred), and **the visual design was redone on 4 Dec 2026** (dark-first "Midnight"). Differences from the original text are in "Implementation notes" below, which win on any conflict.
**Companion documents:** [`REQUIREMENTS.md`](REQUIREMENTS.md), `TECHNICAL_PLAN.md`, `SYSTEM_DESIGN.md`
**Scope:** every screen the system has, how screens connect, what each screen contains and does, and the multi-step flows (visitor and owner) that cross them.

### Implementation notes (1 Dec 2026)

| Topic | What was built |
|---|---|
| Screens | S0 to S10 are built. S11 (guestbook) is deferred with the database. S9 (archived notice) is built as a notice on the project page. |
| Home layout | Availability pill, a statement headline with one gradient phrase, a short intro, "See my work" and "Download résumé" buttons, and social links. From 768px a browser-frame preview of the lead project sits beside the text (hidden on phones). Below: an "at a glance" card, "Selected work" in a layout that adapts to one, two, or three projects, "What I work with", and a closing call to action. |
| Home action | The primary action links straight to the project while exactly one project is published, and to `/projects` otherwise. |
| One project | Home shows only existing projects (no placeholder cards); the "View all projects" link and the previous/next navigation appear only when there is something to link to. |
| Navigation | Header and footer as specified; the Résumé item and footer link appear only when `public/resume.pdf` exists. |
| Theme control | A 44×44 icon button (sun in dark, moon in light) with the accessible name "Switch to light theme" or "Switch to dark theme", announced politely. **Dark is the default for everyone**; only an explicit light choice is saved. |
| Route changes | `RouteFocus` moves focus to the new page's H1 and announces the title. |
| Contact form | Error summary with focus, inline errors, honeypot, Turnstile with a direct-email fallback, preserved values, pending state with `aria-disabled`, and a success panel with focus. |
| Privacy page | Built with a short, plain statement (no analytics, no cookies, theme stored locally). |
| Portrait | When `photo` is set in `profile.yaml`, it takes the hero visual (sitting first on phones) and appears small on About. Without it the hero shows the lead project's preview, or the facts card if there is no preview. |
| Typing line | Under the hero statement; types the `roles` in turn; static for reduced motion; the first role is in the page without JavaScript. |
| Project cards | A "Quick look" disclosure button opens role, period, highlights, and links; cards lift slightly and the preview zooms on hover (mouse only, not for reduced motion). |
| Scroll reveal | Marked sections fade in as they enter the screen; a CSS fail-safe shows everything after 3 seconds. |
| Clock | A live clock row in the "at a glance" card and a "My local time" card on Contact, with the difference from the visitor's own time. |
| Not built | Analytics events (§5.3), because there is no analytics. |

---

## 0. Design Basis and Conventions

### 0.1 Design direction check

**Update, 4 Dec 2026:** the direction below was the *first* design. After review the owner chose a full redesign to a dark-first product style ("Midnight"; see `design_guidelines.md`). The history is kept because the reasoning about skimming recruiters still applies.

The UI/UX skill's design-system generator was run for "personal portfolio developer minimal editorial". Its top match was a *Scroll-Triggered Storytelling* page pattern with a *Brutalism* style. **I rejected both as a poor fit:** scroll-driven chapters work against a recruiter who skims for one to two minutes on a phone, and brutalism's raw look conflicts with the approved "minimal, editorial, content-first" direction. A follow-up style search returned *Minimalism & Swiss Style* (grid-based, single accent, high contrast, no decorative shadows, requires 4.5:1 contrast, keyboard support, visible focus, and reduced-motion), which matches the approved direction and is used here. Color and type tokens remain those in the `REQUIREMENTS.md` §11; fonts stay self-hosted (the generator's hosted-font import would conflict with the privacy and performance rules).

UX guidance from the skill's database that this document applies:
- **Focusable error summary** for failed form validation, with focus moved to it and each item linking to its field, in addition to inline errors (this strengthens the contact form spec in `TECHNICAL_PLAN.md` §5).
- **Active navigation state** on the current item (and `aria-current`).
- **Predictable back button and shareable URLs:** no view state is hidden from the URL; the browser Back button always behaves normally.
- **Empty states** that explain and offer an action, never blank space.
- **Loading feedback** with stable layout and an accessible busy status.

### 0.2 Global rules (apply to every screen)

| Rule | Detail |
|---|---|
| Mobile-first | Layouts are specified for 360px first, then enhanced at 640, 768, 1024, 1280px. No horizontal page scroll at 320px. |
| One H1 per screen | Headings never skip levels. |
| One primary action per screen | Exactly one visually dominant button or link; all others are quieter. |
| Landmarks | `header`, `nav` (labelled), `main` (id `main`), `footer`. Skip link is the first focusable element and targets `#main`. |
| Route change | On client-side navigation: the document title updates, focus moves to the new screen's H1 (`tabindex="-1"`), and the change is announced politely. Back and Forward restore scroll position. |
| Touch and focus | Targets at least 44×44px with at least 8px spacing; focus ring always visible (2px, token `--color-focus`). |
| Motion | 150 to 300ms, `transform` and `opacity` only; all motion off under `prefers-reduced-motion`. |
| Icons | One SVG icon set; decorative icons hidden from assistive tech; icon-only buttons have accessible names. |
| Images | Reserved dimensions (no layout shift); required alt text on meaningful images. |
| State language | Plain, specific, human wording; errors say what to do next. |
| Rendering | All content screens are statically generated. Only `/api/contact` runs at request time. |

### 0.3 URL conventions

Lowercase, hyphenated, no trailing slash, no query-dependent content at launch, and only plain `#name` anchors. Every content screen has a stable, shareable URL, and old URLs survive through redirects (BR-03, BR-12 in `SYSTEM_DESIGN.md`).

---

## 1. Route Map and Screen Hierarchy

### 1.1 Route tree

```
/                              Home                                  [static]
├─ /projects                   Projects index                        [static]
│   └─ /projects/[slug]        Project detail (one per published)    [static, generateStaticParams]
├─ /about                      About                                 [static]
├─ /contact                    Contact (form + direct options)       [static page, client form]
├─ /privacy                    Privacy note (short)                  [static]   (default for Q8)
│
├─ /resume.pdf                 Résumé file (asset, stable URL)       [static asset]
│
├─ not-found                   404 screen                            [static]
├─ error                       Global error screen                   [client boundary]
│
├─ /api/contact                POST only; not a screen               [serverless]
├─ /sitemap.xml  /robots.txt   Machine-readable                      [generated]
└─ /opengraph-image            Share image                           [generated]

Optional (Phase 7, Profiles B/C only):
└─ /guestbook                  Public approved entries + post form   [static shell + client form]
```

### 1.2 Screen inventory

| # | Screen | Route | Level | Primary purpose | Requirement |
|---|---|---|---|---|---|
| S0 | Global shell | all | 0 | Navigation, theme, footer, skip link | FR-7 |
| S1 | Home | `/` | 1 | Orient and route the visitor to work, résumé, or contact | FR-1 |
| S2 | Projects index | `/projects` | 1 | Browse all published work | FR-2 |
| S3 | Project detail | `/projects/[slug]` | 2 | Prove ability with one project | FR-2 |
| S4 | About | `/about` | 1 | Background, skills, experience, education | FR-3 |
| S5 | Contact | `/contact` | 1 | Reach the owner | FR-5 |
| S6 | Privacy note | `/privacy` | 2 | State what data is and is not collected | Q8 default |
| S7 | Résumé file | `/resume.pdf` | asset | Downloadable résumé | FR-4 |
| S8 | Not found | any unknown path | system | Recover from a bad link | UX |
| S9 | Archived project notice | `/projects/[slug]` (archived) | 2 | Explain a retired project without breaking the link | BR-18 |
| S10 | Error | boundary | system | Recover from unexpected failure | UX |
| S11 | Guestbook (optional) | `/guestbook` | 1 | Public notes from visitors | Phase 7 |

### 1.3 Navigation model

**Primary navigation (all screens, header):** name or logo (to Home), Projects, About, Résumé (PDF), Contact. Four items plus home, matching the approved scope.

**Footer (all screens):** public email, social links, Résumé, Privacy, copyright year.

**Navigation matrix** (rows are origin; "✓" means a direct link exists):

| From \ To | Home | Projects | Project | About | Contact | Résumé | Privacy |
|---|---|---|---|---|---|---|---|
| Header/Footer (all) | ✓ | ✓ | | ✓ | ✓ | ✓ | footer only |
| Home | | ✓ (CTA, "All projects") | ✓ (cards) | ✓ (text link) | ✓ | ✓ | |
| Projects index | | | ✓ (cards) | | ✓ (closing line) | | |
| Project detail | | ✓ (breadcrumb) | ✓ (previous/next) | | ✓ (closing CTA) | | |
| About | | ✓ | | | ✓ | ✓ | |
| Contact | | | | | | ✓ (alternative) | ✓ (note by form) |
| 404 / archived / error | ✓ | ✓ | | | ✓ | | |

**Depth rule:** any content is reachable within two clicks of Home. Back always returns to the previous screen (no scripted redirects or history replacement).

---

## 2. Global Shell (S0)

**Purpose:** consistent frame, wayfinding, and preferences on every screen.

| Element | Behavior |
|---|---|
| **SkipLink** | First focusable element; visible on focus; jumps to `#main`. |
| **Header** | Mobile: name on the left, menu button on the right. From 768px: name left, inline nav right. Sticky, with safe-area padding on devices with notches. |
| **Nav items** | Current screen marked with `aria-current="page"` and a non-color indicator (underline). Résumé item is labelled "Résumé (PDF)" and opens in a new tab; its accessible name says so. |
| **MobileNav** | Disclosure pattern: a button with `aria-expanded` and `aria-controls`. Opens a full-width panel under the header. Closes on Escape, on link activation, on route change, and on outside tap. Focus returns to the button when closed by Escape. No focus trap, no scroll lock requirement beyond preventing background scroll while open. |
| **ThemeToggle** | Two states, dark (default) and light. An icon button whose accessible name says what it will do. Persists in one stored key (only the light choice is stored); an inline script applies it before first paint. |
| **Footer** | Email as `mailto:` link, social links (accessible names include destination), Résumé link, Privacy link. |
| **Live region** | One polite status region in the shell for route-change and form announcements. |

**Components:** `SkipLink`, `Header`, `MobileNav`, `ThemeToggle`, `Footer`, `Container`, `SocialLinks` (new), `StatusMessage` (new).

---

## 3. Screen Specifications

Each screen lists: route, rendering, purpose, entry points, data source, layout (mobile first), key components, actions, states, accessibility and SEO notes.

### S1. Home

| | |
|---|---|
| **Route** | `/` |
| **Rendering** | Static |
| **Purpose** | In a few seconds, say who you are, what you are looking for, and show the best work. |
| **Entry points** | Résumé URL, direct typing, search, social profiles |
| **Data** | `getProfile`, `getProjects` (featured; fills remaining slots with newest published, per `SYSTEM_DESIGN.md` §4.2) |
| **Document title** | "Your Name: Role you are seeking" |

**Layout (mobile, top to bottom)**
1. **Hero:** H1 (name), headline, two-to-three-sentence bio excerpt, availability line (if set). Primary action: **"See my work"** (to `/projects`). Secondary text links: "Download résumé", "Contact me".
2. **Featured projects:** H2 "Selected work", up to three project cards stacked in one column.
3. **All projects link:** "View all projects".
4. **Closing contact strip:** one sentence plus a link to `/contact`.

**Desktop enhancement:** Hero text constrained to about 60ch beside or above the cards; cards in a three-column grid at 1024px and up (two columns at 768px).

**Key components:** `Hero`, `FeaturedProjects`, `ProjectCard` (new), `Tag`, `Button`, `Link`, `EmptyState` (new).

**Actions**

| User action | Result |
|---|---|
| Activate "See my work" | Navigate to `/projects` |
| Activate a project card | Navigate to `/projects/[slug]` |
| Activate "Download résumé" | Open `/resume.pdf` in a new tab |
| Activate "Contact me" | Navigate to `/contact` |

**States**

| State | Behavior |
|---|---|
| Normal | As above |
| No published projects | `EmptyState`: "Projects are on the way." with links to résumé and contact; hero unchanged |
| Fewer than three featured | Fill with newest published; no empty slots |

**Accessibility / SEO:** one H1; cards use a single link per card (see S2); meta description from the profile bio; Open Graph image; `Person` structured data (name, job title, URL, social profiles).

---

### S2. Projects Index

| | |
|---|---|
| **Route** | `/projects` |
| **Rendering** | Static |
| **Purpose** | Show all published work, newest first, with enough information to choose one. |
| **Entry points** | Header nav, Home CTA, project breadcrumb, 404 recovery |
| **Data** | `getProjects` (published only, ordered by `published_at` descending) |

**Layout:** H1 "Projects", one-sentence intro, project grid (1 column mobile, 2 at 768px, 3 at 1024px), closing line with a link to Contact.

**Project card contents:** cover image (or designed text-only variant), title (the card's single link), one-line summary, up to four technology tags (then "+N more"), role and period. The whole card is clickable using the single-link "stretched link" pattern so screen reader users hear one link per card, not several.

**Key components:** `ProjectGrid`, `ProjectCard`, `Tag`, `EmptyState`.

**Actions**

| User action | Result |
|---|---|
| Activate a card | Navigate to project detail |
| Activate closing contact link | Navigate to `/contact` |

**States:** Empty (same `EmptyState` as Home) · Normal. No loading state exists because the page is static.

**Deferred (not at launch):** technology filter via `?tech=` once there are more than about eight projects; if added, it must be server-rendered, deep-linkable, and keep Back working.

**Accessibility / SEO:** card images carry alt text from `cover.alt` (decorative variant when the card is text-only); title and description unique; listed in sitemap.

---

### S3. Project Detail

| | |
|---|---|
| **Route** | `/projects/[slug]` |
| **Rendering** | Static via `generateStaticParams` (published and archived slugs only) |
| **Purpose** | Let a recruiter judge your skill from evidence: problem, role, approach, outcome, and links. |
| **Entry points** | Home card, index card, shared link, résumé link, previous/next |
| **Data** | `getProject(slug)` |
| **Unknown or draft slug** | S8 (404). A draft must be indistinguishable from a non-existent slug. |

**Layout (mobile, top to bottom)**
1. **Breadcrumb:** Projects › Project title (`nav` with an accessible label; current item not a link).
2. **ProjectHeader:** H1 title, summary, then a definition list: Role, Period, Stack (tags).
3. **Links row:** "View source" (repository) and "Live demo", only if present, shown as clear buttons with the destination in the accessible name and "opens in a new tab" noted.
4. **Cover figure:** image with required alt, or omitted if none.
5. **Body (MDX):** H2 sections (Problem, Approach, Outcome by convention). Code blocks and tables scroll inside their own container. Images use the `figure` component with required alt.
6. **ProjectNav:** previous and next project (by publication order), with titles.
7. **Closing CTA:** "Interested in working together?" with a link to `/contact`.

**Desktop enhancement:** header meta (role, period, stack) sits beside the summary; body keeps a reading width of about 70ch.

**Key components:** `Breadcrumbs` (new), `ProjectHeader`, `Tag`, `Button`, `ProseContainer` (new), MDX component map, `ProjectNav` (new).

**Actions**

| User action | Result |
|---|---|
| Activate breadcrumb "Projects" | Navigate to `/projects` |
| Activate "View source" / "Live demo" | Open external URL in a new tab with `rel="noopener noreferrer"` |
| Activate previous/next | Navigate to that project (focus to its H1) |
| Activate closing CTA | Navigate to `/contact` |

**States**

| State | Behavior |
|---|---|
| Ongoing project | Period shown as "Month Year to Present" |
| No links | Links row omitted |
| No cover | No figure; header spacing unchanged |
| Only project | Previous/next omitted |
| Archived | S9 notice at top: "This project is no longer listed." Content shown below if retained, or a redirect applies if configured |

**Accessibility / SEO:** per-project title, description (from `summary`), canonical URL, Open Graph image (cover or default); `CreativeWork` structured data optional; last-modified in sitemap from `published_at`.

---

### S4. About

| | |
|---|---|
| **Route** | `/about` |
| **Rendering** | Static |
| **Purpose** | Give context behind the work: who you are, what you know, where you studied and worked. |
| **Data** | `getProfile`, technologies by category, experience, education |

**Layout (mobile, top to bottom):** H1 (name or "About"); bio paragraph(s) (optional photo if Q10 is answered yes, with alt text); **Skills** (H2) grouped by category; **Experience** (H2) as a vertical timeline, newest first, each with organization, title, period, and up to six highlights; **Education** (H2); résumé link with last-updated date; closing link to Contact.

**Key components:** `SkillsList`, `ExperienceTimeline`, `EducationList` (new), `ResumeLink` (new), `Tag`.

**Actions:** Download résumé (new tab); go to Contact.

**States:** Optional sections (Experience, Education) are omitted entirely if there is no data, with no empty headings. For an early-career profile it is expected that Experience may be short or absent; the page stays balanced without it.

**Accessibility / SEO:** timeline is a semantic ordered list, not a graphic; dates are in `<time>` elements; skills are lists, not a tag cloud.

---

### S5. Contact

| | |
|---|---|
| **Route** | `/contact` |
| **Rendering** | Static page; the form posts to `/api/contact` |
| **Purpose** | Make reaching you easy and reliable, with a fallback that works even when the form does not. |
| **Entry points** | Header nav, every closing CTA, footer |
| **Data** | `getProfile` (email, socials, availability) |

**Layout (mobile, top to bottom)**
1. H1 "Contact", availability line and (if answered, Q11) a response-time note.
2. **Direct options:** "Prefer email? you@domain" (as `mailto:`) and social links. These are placed **above** the form so the fallback is always visible without scrolling past the form.
3. **ContactForm** (see below).
4. Short privacy note: "Your message is emailed to me and not stored" with a link to `/privacy`.

**Desktop enhancement:** form on the left (about 60%), direct options on the right; same reading order in the DOM.

**ContactForm specification**

| Item | Specification |
|---|---|
| Fields | Name (`autocomplete="name"`), Email (`type="email"`, `autocomplete="email"`), Message (textarea, 10 to 2000 characters, live character counter announced politely only when approaching the limit) |
| Labels | Visible label above every field; helper text where needed; never placeholder-only; required fields marked in text ("required"), not by color alone |
| Honeypot | Hidden from users and assistive tech, removed from the tab order, labelled innocuously |
| Bot check | Turnstile widget placed before the submit button; wrapper component `BotCheck` (new); if it fails to load, the form shows the direct-email fallback and keeps the button disabled with an explanation |
| Submit button | Label "Send message"; while pending: disabled, label "Sending…", form `aria-busy="true"` |
| Validation timing | On submit, and on blur after a field has been touched once. Never on every keystroke. Corrects itself as the user fixes a field. |
| Error presentation | **Error summary** at the top of the form (heading "There is a problem", a link per error pointing at its field), focus moved to the summary after a failed submit; **plus** inline error text under each invalid field wired with `aria-describedby` and `aria-invalid="true"` |
| Value preservation | Typed values are never cleared on error |
| Success | Form is replaced by a confirmation panel: heading "Message sent", short text, link back to Projects, and a "Send another message" button. Focus moves to the panel heading. Announced politely. |
| Failure (server) | Panel with the failure message and the direct email shown prominently; the form values remain available |

**Actions**

| User action | Result |
|---|---|
| Type in a field, leave it | Validate that field; show or clear its inline error |
| Press "Send message" with errors | Error summary appears and receives focus; no network call |
| Press "Send message" valid | Pending state, POST to `/api/contact` |
| Activate an error summary link | Focus moves to the invalid field |
| Activate email or social link | `mailto:` or external site (new tab) |
| "Send another message" | Reset form and bot check; focus to the first field |

**States:** idle · field-invalid · summary-shown · submitting · success · error-validation (422) · error-bot-check (400) · error-rate-limited (429) · error-delivery (502/network). The full flow is in §4, F3.

**Accessibility / SEO:** `autocomplete` tokens set; error text meets 4.5:1 and is not color-only; status announcements via the shell's live region; the page is useful with JavaScript disabled (direct options); title "Contact: Your Name".

---

### S6. Privacy Note

| | |
|---|---|
| **Route** | `/privacy` |
| **Rendering** | Static |
| **Purpose** | State plainly what is collected and what is not. *Not legal advice; wording to be confirmed under Q8.* |
| **Content** | Contact messages are emailed and not stored; analytics are cookieless; no accounts; third parties involved (email delivery, bot check, analytics, hosting); how to ask for deletion of an emailed message; contact address; last-updated date |
| **Components** | `ProseContainer`, `Heading`, `Link` |
| **Actions** | Back to Contact; go Home |

---

### S7. Résumé File

| | |
|---|---|
| **Route** | `/resume.pdf` |
| **Type** | Static asset at a stable URL; no HTML screen |
| **Behavior** | Opens in a new tab. The visible date next to every résumé link is "Updated Month Year" from `profile.resume.updatedAt` (BR-13). |
| **Accessibility** | Link text states the format and that it opens in a new tab ("Résumé, PDF, opens in a new tab"). The PDF itself should be tagged and have a text layer (not a scanned image). |
| **Failure** | A missing file fails the build (the link is never shown without a file). |

---

### S8. Not Found (404)

| | |
|---|---|
| **Route** | Any unmatched path, draft slugs, and unknown slugs |
| **Purpose** | Recover from a bad or outdated link without a dead end |
| **Layout** | H1 "Page not found", one sentence, primary action "Go to home", secondary links "See projects" and "Contact" |
| **Behavior** | Returns HTTP 404. Does not reveal whether a draft exists. Title "Page not found: Your Name". |

### S9. Archived Project Notice

| | |
|---|---|
| **Route** | `/projects/[slug]` for archived items |
| **Behavior** | If a redirect exists, redirect (308). Otherwise render the notice "This project is no longer listed." with links to Projects and Home (and the project body only if you chose to keep it public). Excluded from the index and sitemap. |

### S10. Error

| | |
|---|---|
| **Trigger** | Unexpected rendering or runtime failure |
| **Layout** | H1 "Something went wrong", one sentence, primary action "Try again" (re-renders the segment), secondary "Go to home" and the direct email |
| **Behavior** | Never shows stack traces or internal messages; details go to redacted server logs. Focus moves to the H1. |

### S11. Guestbook (Optional, Phase 7)

| | |
|---|---|
| **Route** | `/guestbook` |
| **Purpose** | Let visitors leave short public notes, moderated before display |
| **Layout** | H1, short guidelines, list of approved entries (name, date, text, plain text only), form (display name, message up to 280 characters, bot check) |
| **Actions** | Submit entry → "Thanks. Your note will appear after it has been reviewed." (status is `pending`; nothing public yet) |
| **States** | Empty ("No notes yet. Be the first."), pending confirmation, validation errors (same pattern as S5), rate limited, database unavailable ("Guestbook is temporarily unavailable.") |
| **Rules** | Text rendered as plain text only (BR-16); moderation by owner script (no UI). Included only if Q6 is answered yes. |

---

## 4. Multi-Step User Flows

This system has **no sign-up, login, or user accounts** (by design). "Onboarding" therefore means two things here: the visitor's first-visit orientation, and the owner's first-time setup. "Creation" and "data mutation" are owner flows performed through Git, plus the visitor's contact submission.

### F1. First-time visitor (recruiter skim): orientation

**Goal:** reach convincing evidence and a next step in under two minutes.
**Actors:** recruiter on a phone (typical) or desktop.

```mermaid
flowchart TD
    A["Opens site from résumé link"] --> B["Home: hero and featured work"]
    B --> C{"What do they want?"}
    C -- "See evidence" --> D["Opens a project card"]
    C -- "Quick facts" --> E["Downloads résumé"]
    C -- "Ready to reach out" --> F["Contact"]
    D --> G["Reads problem, role, outcome; opens repo or demo"]
    G --> H{"Convinced?"}
    H -- "Yes" --> F
    H -- "Wants more" --> I["Previous/next project or Projects index"]
    I --> D
```

| Step | Visitor does | System responds | Screen |
|---|---|---|---|
| 1 | Taps the résumé URL | Static page from CDN; no layout shift; theme matches system | S1 |
| 2 | Reads hero | Name, headline, availability, one primary action | S1 |
| 3 | Opens a featured project | Navigates; focus on H1; Back returns to Home at the same scroll position | S3 |
| 4 | Scans role, stack, outcome; opens repo or demo | External link opens in a new tab | S3 |
| 5 | Chooses next step: résumé, another project, or contact | Direct links at the end of the page | S3, S7, S5 |

**Exit criteria:** visitor reached a project, the résumé, or the contact screen. **Failure branches:** broken or outdated link (S8, S9); slow connection (static page and reserved image dimensions keep the page usable while images load).

### F2. Deep link arrival

**Trigger:** a link to `/projects/[slug]` in a résumé or message.

| Step | System behavior |
|---|---|
| 1 | Page renders with breadcrumb, so the visitor can reach the full index in one tap |
| 2 | Back button leaves the site normally (no history trapping) |
| 3 | If the slug was renamed: 308 redirect to the new slug; if archived without redirect: S9; if unknown or draft: S8 |

### F3. Contact submission (visitor creates a message)

```mermaid
flowchart TD
    A["Opens Contact"] --> B["Fills name, email, message"]
    B --> C["Completes bot check"]
    C --> D["Presses Send message"]
    D --> E{"Client validation passes?"}
    E -- "No" --> F["Error summary shown and focused; inline errors; values kept"]
    F --> B
    E -- "Yes" --> G["Button disabled; form busy; status: Sending"]
    G --> H["POST /api/contact"]
    H --> I{"Response"}
    I -- "200" --> J["Confirmation panel; focus on its heading"]
    I -- "422" --> K["Field errors mapped; summary focused"]
    K --> B
    I -- "400" --> L["Bot check reset; ask user to try again"]
    L --> C
    I -- "429" --> M["Wait message with retry hint"]
    M --> D
    I -- "502 or network" --> N["Failure panel with direct email; values kept"]
    N --> D
```

| Step | Visitor does | System responds |
|---|---|---|
| 1 | Opens `/contact` | Direct email visible above the form; form idle |
| 2 | Fills fields | Per-field validation on blur after first touch; character counter near the limit |
| 3 | Completes the bot check | Token obtained; if it cannot load, form explains and points to email |
| 4 | Presses **Send message** with invalid data | Error summary appears, takes focus; each item links to its field; inline errors shown; **no request sent** |
| 5 | Corrects and resubmits | Errors clear as fixed |
| 6 | Valid submit | Button disabled, label "Sending…", form busy |
| 7a | Server returns 200 | Confirmation panel replaces the form; focus on heading; message announced politely |
| 7b | Server returns 422 | Server-side field errors mapped to inputs; summary focused |
| 7c | Server returns 400 | Bot check reset; message "We could not verify the form. Please try again." |
| 7d | Server returns 429 | "Too many attempts. Please try again in a moment." (retry hint honored) |
| 7e | Server returns 502 or network failure | Failure panel; direct email shown prominently; typed values preserved; retry allowed |
| 8 | Honeypot filled (bot) | Server returns 200-style success; nothing is sent (BR-09) |

**Data mutation:** none persisted. One outbound email is sent (BR-09, BR-10). **Exit criteria:** confirmation shown, or the visitor has a working alternative (email).

### F4. Theme preference (small state change)

| Step | Behavior |
|---|---|
| 1 | First visit: dark theme for everyone (no flash) |
| 2 | Visitor activates ThemeToggle: switches between Dark and Light |
| 3 | Choice applied immediately; stored under one key; announced politely ("Dark theme") |
| 4 | Later visits: stored choice applied before first paint |

### F5. Mobile navigation

| Step | Behavior |
|---|---|
| 1 | Visitor taps the menu button; panel opens; `aria-expanded="true"` |
| 2 | Visitor taps a link: panel closes, route changes, focus to the new H1 |
| 3 | Escape or outside tap closes the panel; focus returns to the button |

### F6. Owner first-time setup (onboarding)

**Goal:** a working, secure production site from a fresh clone. Maps to Phases 0 and 5.

| Step | Owner does | System enforces |
|---|---|---|
| 1 | Clones repo; installs with the pinned runtime and lockfile | Version pin and frozen lockfile |
| 2 | Copies `.env.example` to local env; leaves keys empty for local dev | Startup validation names any missing variable |
| 3 | Runs local server | Fake mailer and no-op bot check active (blocked in production) |
| 4 | Fills `profile.yaml`, skills, experience, education; adds `resume.pdf` and its date | Schema validation; BR-13 check |
| 5 | Adds the first project (F7) | Content validation |
| 6 | Creates email provider account, verifies sending domain, creates a **send-only** key | Least privilege |
| 7 | Creates bot-check site (public key and secret) | Keys stored only in the host's secret store |
| 8 | Connects the repository to hosting; sets production variables | Preview deployments use test keys |
| 9 | Points the custom domain; confirms HTTPS | HSTS, redirect to canonical host |
| 10 | Runs the release checklist (`TECHNICAL_PLAN.md` §9.5) | Header, secret, and accessibility checks pass |

### F7. Owner creates and publishes a project (creation)

```mermaid
flowchart TD
    A["Create branch"] --> B["Add content/projects/slug.mdx with status draft"]
    B --> C["Add cover image and alt text if any"]
    C --> D["Run local preview and content validation"]
    D --> E{"Valid?"}
    E -- "No" --> F["Read error naming file and field; fix"]
    F --> D
    E -- "Yes" --> G["Open pull request"]
    G --> H["CI: validation, tests, accessibility, performance"]
    H --> I["Review preview deployment on phone and desktop"]
    I --> J["Set status published, set order if featured"]
    J --> K["Merge to main"]
    K --> L["Production release; project appears in index and sitemap"]
```

| Step | Owner does | System responds |
|---|---|---|
| 1 | Creates a branch; adds one MDX file (slug from the filename) with frontmatter and body | Draft is invisible everywhere (BR-01) |
| 2 | Adds a cover image with required alt text | Build fails if alt is missing (BR-06) |
| 3 | Runs validation | Precise error: file, field, rule (for example "more than three featured") |
| 4 | Opens a pull request | CI runs content validation, tests, accessibility, and performance budgets |
| 5 | Reviews the preview deployment | Draft projects hidden even in preview unless explicitly enabled |
| 6 | Sets `status: published`, fills `publishedAt`, optionally `featured` and `order` | BR-04, BR-05 enforced |
| 7 | Merges | Production release is atomic; sitemap updated; project visible in Home (if featured), index, and detail |

### F8. Owner edits, renames, or archives a project (data mutation)

| Change | Owner does | System enforces |
|---|---|---|
| **Edit text or links** | Edits the MDX file; PR; merge | Validation; atomic release |
| **Change featured set** | Updates `featured` and `order` | At most three; unique orders; only published may be featured |
| **Rename slug** | Renames the file **and** adds a redirect entry from old to new path | CI rejects a published-slug change without a redirect (BR-03); loop, chain, and shadow checks (BR-12) |
| **Unpublish temporarily** | Sets `status: draft` | Removed from index and sitemap; direct URL gives S8 |
| **Archive** | Sets `status: archived`; optionally adds a redirect to a replacement | Removed from index and sitemap; URL shows S9 or redirects |
| **Delete** | Only allowed for never-published projects, or with a redirect in place | CI check (BR-18) |

### F9. Owner updates the résumé (data mutation)

| Step | Owner does | System enforces |
|---|---|---|
| 1 | Replaces `public/resume.pdf` | The file's content hash changes |
| 2 | Updates `resume.updatedAt` in the profile | CI fails if the file changed but the date did not (BR-13) |
| 3 | PR → merge | New release; every résumé link shows the new date; URL unchanged |

### F10. Optional (Phase 7): guestbook post and moderation

| Step | Actor | Behavior |
|---|---|---|
| 1 | Visitor opens `/guestbook`, fills name and message, completes bot check | Same validation pattern as F3 |
| 2 | Visitor submits | Row inserted with status `pending`; confirmation says it will appear after review; rate limit applies |
| 3 | Owner runs the moderation script and reviews the pending queue | Script uses the `moderator` role (update status only) |
| 4 | Owner approves or rejects | Single transactional update from `pending` only; `moderated_at` set (BR-15) |
| 5 | Approved entry appears on `/guestbook` | Plain text rendering (BR-16); a second concurrent action reports "already moderated" |

### F11. Recovering from a bad link

| Trigger | Result |
|---|---|
| Unknown or draft URL | S8 with links Home, Projects, Contact |
| Old slug with redirect | 308 to the new URL; user lands on the right project |
| Archived without redirect | S9 notice with links to Projects and Home |
| Runtime failure | S10 with "Try again", Home, and direct email |

---

## 5. Cross-Cutting Behavior

### 5.1 Focus and announcement summary

| Moment | Focus moves to | Announcement |
|---|---|---|
| Route change | New screen's H1 | Page title (polite) |
| MobileNav opens | Stays on the button; first link reachable by Tab | `aria-expanded` state |
| MobileNav closes by Escape | Menu button | None |
| Contact validation fails | Error summary container | Summary heading |
| Error summary item activated | The invalid field | None |
| Contact success | Confirmation heading | "Message sent" (polite) |
| Contact server failure | Failure panel heading | Failure message (assertive only for failure) |
| Theme changed | Stays on the toggle | "Dark theme" (polite) |

### 5.2 Responsive behavior summary

| Screen | 360px | 768px | 1024px and up |
|---|---|---|---|
| Header | Name + menu button | Inline nav | Inline nav, wider spacing |
| Home | Single column; cards stacked | Cards in 2 columns | Cards in 3 columns |
| Projects | 1 column | 2 columns | 3 columns |
| Project detail | Single column; meta stacked | Meta beside summary | Meta beside summary; 70ch body |
| About | Sections stacked | Skills in 2 columns | Timeline with side-by-side dates |
| Contact | Direct options, then form | Same order, wider fields | Two columns (form, direct options) |

### 5.3 Analytics events (privacy-friendly, no personal data)

Sent only through the cookieless analytics product (Q16); no names, emails, or message text. Campaign parameters on incoming links (for example a source tag per application) pass through to the analytics tool so you can see which applications drive visits.

| Event | Trigger |
|---|---|
| `project_open` (slug) | Project detail viewed |
| `resume_open` | Résumé link activated |
| `contact_submit_success` | 200 response |
| `contact_submit_error` (code) | Non-200 response (status code only) |
| `external_link` (repo or demo) | Repository or demo link activated |

### 5.4 New components introduced by this document

**Built:** `ProjectCard`, `ProjectGrid`, `Breadcrumbs`, `ProjectNav`, `EmptyState`, `ErrorSummary`, `BotCheck`, `TagList`. **Not built as separate components:** `ProseContainer` (the `.prose` style class instead), `EducationList`, `ResumeLink`, and `SocialLinks` (rendered inline on the About page and in the footer), and `StatusMessage` (inline live regions instead).

These are additions to the scaffolding in `TECHNICAL_PLAN.md` §1.2 and are built on existing primitives (composition, no inheritance):

| Component | Location | Used by |
|---|---|---|
| `ProjectCard` | `components/sections` | S1, S2 |
| `Breadcrumbs` | `components/layout` | S3 |
| `ProjectNav` | `components/sections` | S3 |
| `ProseContainer` | `components/ui` | S3, S6 |
| `EducationList`, `ResumeLink` | `components/sections` | S4 |
| `SocialLinks` | `components/layout` | S0, S5 |
| `EmptyState` | `components/ui` | S1, S2, S11 |
| `StatusMessage` (live region) | `components/ui` | S0, S5, S11 |
| `ErrorSummary` | `components/forms` | S5, S11 |
| `BotCheck` | `components/forms` | S5, S11 |

---

## 6. Traceability

| Screen / flow | Requirements (FR) | Business rules | Backlog phase |
|---|---|---|---|
| S0 Global shell | FR-7 | n/a | Phase 0 (0.7) |
| S1 Home | FR-1 | BR-01, BR-04, BR-05 | Phase 2 (2.3) |
| S2 Projects index | FR-2 | BR-01 | Phase 2 (2.4) |
| S3 Project detail, S9 | FR-2 | BR-01, BR-03, BR-06, BR-18 | Phase 2 (2.4, 2.7) |
| S4 About | FR-3 | n/a | Phase 2 (2.5) |
| S5 Contact, F3 | FR-5 | BR-09, BR-10 | Phase 3 |
| S6 Privacy | Q8 default | BR-20 | Phase 4 |
| S7 Résumé | FR-4 | BR-13 | Phase 2 (2.6) |
| S8, S10, F11 | UX | n/a | Phase 2 and Phase 5 |
| S11, F10 | Optional | BR-15, BR-16, BR-17 | Phase 7 |
| F6 Owner setup | n/a | BR-19, BR-20 | Phase 0 and Phase 5 |
| F7 to F9 Owner content flows | FR-2, FR-4 | BR-02 to BR-08, BR-12, BR-13, BR-18, BR-19 | Phase 1 and Phase 6 |

---

## 7. Open Items Specific to Screens and Flows

These add to the 18 questions in `SYSTEM_DESIGN.md` §6.

| ID | Question | Default assumed | Status |
|---|---|---|---|
| SF1 | Wording of the primary Home action: "See my work", "View projects", or something with your voice? | "See my work" | **Applied:** "See my work" |
| SF2 | Should the résumé open in a new tab or download directly? | Open in a new tab (works well on phones) | **Applied:** new tab |
| SF3 | Do you want a photo on About (ties to Q10)? | No photo | **Applied:** no photo |
| SF4 | Should project pages show a "Contact me about this" call to action, or keep one generic contact CTA? | One generic closing CTA | **Applied:** one generic closing CTA |
| SF5 | Is a separate Privacy page acceptable, or should the note live only in the footer and contact form (ties to Q8)? | Separate short page | **Applied:** separate Privacy page |
| SF6 | Is a technology filter on Projects wanted from the start? | No; revisit above about eight projects | **Applied:** no filter |
| SF7 | Should the direct email be shown as plain text (easy to copy) in addition to the `mailto:` link? | Yes, both | **Applied:** the address is the visible link text |
