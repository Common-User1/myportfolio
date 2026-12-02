# Documentation

These documents describe the portfolio at `https://michaeljohnfelices.vercel.app`: what it must do, how it is built, and how it is run. They were written before the build and **reviewed against the launched site on 1 Dec 2026**.

**Order of authority:** [`DECISIONS_AND_CORRECTIONS.md`](DECISIONS_AND_CORRECTIONS.md) wins on any conflict. Then the specific document for the topic. Every document carries a status block at the top saying what is built and what is not.

| Document | Read it for | Status |
|---|---|---|
| [`REQUIREMENTS.md`](REQUIREMENTS.md) | What the product is, why, and the constraints it follows | Current |
| [`TECHNICAL_PLAN.md`](TECHNICAL_PLAN.md) | Directory structure, modules, patterns, data flow, testing, and the build backlog | Current; backlog shows what is done |
| [`SYSTEM_DESIGN.md`](SYSTEM_DESIGN.md) | Business workflow, rules and invariants, security, and the (deferred) database schema | Current; the database is deferred |
| [`SCREEN_FLOWS.md`](SCREEN_FLOWS.md) | Every screen, the route map, and the visitor and owner flows | Current |
| [`design_guidelines.md`](design_guidelines.md) | Design tokens, layout, components, and accessibility checklists | Current; tokens match `tokens.css` |
| [`API.md`](API.md) | Endpoints, environment variables, side-effect checklists, known issues | Current |
| [`CI_CD_ROADMAP.md`](CI_CD_ROADMAP.md) | Pipeline and deployment: the Vercel path in use, and the deferred VPS path | Vercel path current; VPS path is reference only |
| [`DECISIONS_AND_CORRECTIONS.md`](DECISIONS_AND_CORRECTIONS.md) | The decision log, deliberate differences from the plan, known limitations | Living document |

## Status words used in the documents

| Word | Meaning |
|---|---|
| **Done** | Built, and covered by a test or a manual check |
| **Partly done** | Built in part; the gap is named |
| **Not built** | Planned, not started |
| **Deferred** | Decided against for now, with a trigger for revisiting |

## Keeping the documents true

- Change code and its document in the same commit.
- A new route or environment variable must appear in `API.md` and `.env.example`.
- When a decision changes, add a line to `DECISIONS_AND_CORRECTIONS.md` first, then fix the document it affects.
