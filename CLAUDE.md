# CLAUDE.md

Personal portfolio at **hefker.dev** (Astro + Tailwind static site, Cloudflare Pages).

## Gotchas (not obvious from the code)

- Package manager is **pnpm**, not npm — `pnpm-workspace.yaml` gates the esbuild/sharp build allowlist.
- Tailwind v4 is wired via **`@tailwindcss/vite`**, NOT `@astrojs/tailwind`. Activated by `@import "tailwindcss";` in `src/styles/global.css`. Edit that file for global styles; don't add `tailwind.config.js` unless customizing `@theme`.
- Zero JS by default. Add a framework island only when interactivity genuinely demands it (`pnpm astro add <framework>`).
- `/notes` will use Content Collections (`src/content/`) — don't roll a custom Markdown loader.
- No CMS/database/backend. If a feature seems to need server logic, reconsider before reaching for Workers.

## Working style

Owner is a solo dev learning web dev via this project. Explain *why* a pattern is used (Astro mental model, islands, content collections), not just what to type. Prefer idiomatic Astro over clever tricks. Write working code, no scaffolding TODOs.

## Agent skills

### Issue tracker

Issues and PRDs live as markdown files under `.scratch/<feature-slug>/` (no GitHub round-trip). See `docs/agents/issue-tracker.md`.

### Triage labels

Five canonical roles, default names (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `CONTEXT.md` + `docs/adr/` at repo root. See `docs/agents/domain.md`.
