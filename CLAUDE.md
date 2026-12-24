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

Single-page dark-only portfolio (no light mode, no theme toggle). Three languages: `/` (en), `/fr`, `/ar` all render the same component with `initialLang`.

- [src/app/portfolio2.tsx](src/app/portfolio2.tsx) — the whole home UI (`"use client"`): hero, `#work` (Voteer + Sila headline pair, then a grid of the other projects), `#skills` (five layers from `skillLayers`), `#journey`, `#about`, `#contact`, the `Ask Ouss` chat (`useCompanion`, animated open/close, typing dots, word-by-word reply reveal) and the compact-on-scroll navbar (slim strip after the hero, unfolds on hover/focus). Translations live at the top of this file.
- [src/app/portfolio2.css](src/app/portfolio2.css) — all styling, shared with the case-study pages. Every `.band` is `100svh - --peek` tall so the next section peeks in.
- [src/app/projects/[slug]/page.tsx](src/app/projects/[slug]/page.tsx) — case studies (`study.css`).
- [src/components/loop-video.tsx](src/components/loop-video.tsx) — muted auto-playing video that crossfades two copies for a seamless loop; plays only when visible and never under reduced motion.
- [src/components/services-stage.tsx](src/components/services-stage.tsx) — interactive WebGL services reel at the top of `#skills` (tabs, autoplay until someone interacts, pause, translated copy from `services` in the translations). [services-scene.ts](src/components/services-scene.ts) is the raw WebGL renderer (no library, loaded only when near the viewport); [services-shapes.ts](src/components/services-shapes.ts) builds the five point clouds, caption anchors and the lime signal's path. Without WebGL the copy and tabs still work.
- [src/components/sound.tsx](src/components/sound.tsx) — `SoundProvider` (mounted in the root layout so music survives navigation) and `SoundButton` (navbar). Plays `/everything.mp3` by default; browsers need a first click/tap/key before audio can start. Opt-out is remembered in localStorage (`p2-sound`). Silent on `/admin`.
- [src/lib/portfolio.ts](src/lib/portfolio.ts) — content (`profile`, `projects`, `experience`, `education`, `skillLayers`, …). [src/lib/case-studies.ts](src/lib/case-studies.ts) — case-study copy and slugs.
- [src/app/layout.tsx](src/app/layout.tsx) — root layout and metadata. Site URL is `https://oussamabenberkane.com`.

`public/everything.mp3` is a trimmed loop of the source track, cut from 0:34.8 (where the vocal enters). The full-length `public/music.mp3` is git-ignored on purpose; re-cut with ffmpeg if the start point needs to move.

## Conventions

- Path alias `@/*` → `./src/*` (see [tsconfig.json](tsconfig.json)). TypeScript `strict: true`.
- Fonts: Geist via `next/font/google` in portfolio2.tsx (`--p2-sans`); headings use Georgia.
- Motion is CSS-only except the WebGL services reel (reveals use `[data-reveal]` + an IntersectionObserver); `prefers-reduced-motion` disables auto-play video, reveals and loops.
