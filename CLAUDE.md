# CLAUDE.md

Online takeout ordering for a coffee shop. Medusa (v2) is a headless API consumed by a single client: a Progressive Web App used on desktop and mobile. Everything is TypeScript.

## Read first
- `docs/context.md` — project context, architecture, constraints
- `docs/plan-animations.md` — current plan (brewing animations)

## Rules
- TypeScript only (strict mode). No plain JS source files.
- Medusa is API-only: no business logic in the client that belongs in the backend.
- The PWA is mobile-first: design and test at phone width first.
- Animations are driven by state (order/brew status), not hard-coded timelines in UI components.
- Keep docs in `docs/` up to date when a plan or decision changes.
