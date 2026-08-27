# CLAUDE.md

Personal portfolio at **hefker.dev** (Astro + Tailwind + daisyUI static site, Cloudflare Pages).

## Gotchas (not obvious from the code)

- Package manager is **pnpm**, not npm — `pnpm-workspace.yaml` gates the esbuild/sharp build allowlist.
- Tailwind v4 is wired via **`@tailwindcss/vite`**, NOT `@astrojs/tailwind`. Activated by `@import "tailwindcss";` in `src/styles/global.css`. Edit that file for global styles; don't add `tailwind.config.js` unless customizing `@theme`.
- Every colour token comes from **daisyUI 5**, loaded by `@plugin "daisyui";` in `src/styles/global.css` — there is no `daisyui` key in any config file. The two custom themes are `@plugin "daisyui/theme"` blocks in that same file: `hefker` (default, light) and `hefker-dark` (`prefersdark`, so dark follows the OS — there is no toggle). Style with the semantic tokens those themes define (`bg-base-100`, `text-base-content/85`, `text-primary`, `.link`) so both themes stay in step; raw Tailwind palette colours (`text-slate-600`, `bg-white`) are theme-blind and break in dark mode. The one place that opts out is `src/styles/resume-print.css`, standalone by design — no Tailwind, no daisyUI, no theme variables.
- Zero JS by default. Add a framework island only when interactivity genuinely demands it (`pnpm astro add <framework>`).
- `/notes` will use Content Collections (`src/content/`) — don't roll a custom Markdown loader.
- The resume document is rendered by Playwright (`pnpm resume:document`) and committed as `public/resume.pdf`; `pnpm build` must never invoke it, so a broken document build can't take the site down. See `docs/adr/0001-resume-pdf-pipeline.md`. On NixOS, Playwright's bundled Chromium won't run: set `RESUME_DOCUMENT_BROWSER` to an absolute path to a Chromium-family executable (`RESUME_DOCUMENT_BROWSER=(command -v brave)` — a bare name is not resolved against `PATH`).
- `pnpm resume:document:private` renders the local-only full-contact variant into the gitignored `.private/`. Its contact facts live *outside* the repo (`~/.config/hefker.dev/resume-private-contact.yaml`, or `RESUME_PRIVATE_CONTACT`); the generator refuses a path inside it. The path reaches the print route as the compile-time constant `__RESUME_PRIVATE_CONTACT__` (`null` in `astro.config.mjs`) and must never become an env var the route reads — `pnpm build` would inherit it. Never add a workflow, script, or default that can produce this variant in CI.
- Regeneration in CI is `.github/workflows/resume-document.yml`, which commits the PDF back to the pushed branch. Its path filters are the list of document inputs; adding a new input means adding it there and to `scripts/resume-document-pipeline.test.ts`.
- No CMS/database/backend. If a feature seems to need server logic, reconsider before reaching for Workers.

## Agent skills

### Issue tracker

Issues and PRDs live as markdown files under `.scratch/<feature-slug>/` (no GitHub round-trip). See `docs/agents/issue-tracker.md`.

### Triage labels

Five canonical roles, default names (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `CONTEXT.md` + `docs/adr/` at repo root. See `docs/agents/domain.md`.
