# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

# This is NOT the Next.js you know

This version (Next.js 16.2.4, React 19.2.4) has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.

## Commands

- `npm run dev` — start dev server (http://localhost:3000)
- `npm run build` — production build
- `npm run start` — serve production build
- `npm run lint` — ESLint (flat config in [eslint.config.mjs](eslint.config.mjs), extends `eslint-config-next/core-web-vitals` + `/typescript`)

No test runner is configured.

## Architecture

Single-page magazine-profile portfolio (no terminal mode, no theme toggle; light/dark follows `prefers-color-scheme`).

- [src/app/page.tsx](src/app/page.tsx) — the whole UI (`"use client"`): `Cover` (violet block, duotone portrait, orchestrated CSS load-in), `Features` (Wedey / Voteer / Orkestra spreads in layouts a/b/c, `Clip` plays on hover/focus or via the Play button), `Index` (other projects), `Career` (ledger + education), `Profile`, `Contact`, `Footer` (© is the quiet `/admin` link), and the `AskDialog` (native `<dialog>`). Analytics: `initTracking` + `trackSection` over the `SECTIONS` ids.
- [src/lib/portfolio.ts](src/lib/portfolio.ts) — all content (`profile`, `projects` incl. `story`/`caption`/`line`, `experience`, `education`, `bio`, `pullQuote`, …). Edit copy here, not in page.tsx. `testimonials` are unrendered placeholders.
- [src/app/layout.tsx](src/app/layout.tsx) — root layout and metadata. Site URL is `https://oussamabenberkane.com`.
- [src/app/globals.css](src/app/globals.css) — Tailwind v4 + hand-written component CSS and tokens (`--accent` #6C47FF, `--accent-ink` for text), plus a `prefers-reduced-motion` safety net.

## Conventions

- Path alias `@/*` → `./src/*` (see [tsconfig.json](tsconfig.json)). TypeScript `strict: true`.
- Fonts via `next/font/google` in [page.tsx](src/app/page.tsx): Instrument Serif / Geist / Geist Mono as `--f-display` / `--f-body` / `--f-mono`.
- Motion is CSS-only plus the local `useReducedMotion` hook (clips never auto-play under reduced motion; the Play button still works).
