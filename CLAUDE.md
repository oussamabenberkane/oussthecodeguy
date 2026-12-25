# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

# This is NOT the Next.js you know

This version (Next.js 16.2, React 19.2) has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.

## How to work here

- Use every skill and plugin that helps with the task, without being asked.
- When a decision is the owner's, ask, and always say which option you recommend.
- Don't test or check screens (browser, screenshots, preview) unless the owner explicitly asks. For code changes, run the build, lint and type check instead.
- When the work is done and those pass, commit and push straight to `main`, without asking first. Commit only the files the task changed. Commit messages follow [commit-convention.md](commit-convention.md): `type(module): description`, one line, no `Co-Authored-By` or other AI attribution.

## Commands

- `npm run dev` — start dev server (http://localhost:3000)
- `npm run build` — production build
- `npm run start` — serve production build
- `npm run lint` — ESLint (flat config in [eslint.config.mjs](eslint.config.mjs), extends `eslint-config-next/core-web-vitals` + `/typescript`)
- `npx tsc --noEmit` — type check; CI runs it as its own step
- `npm test` — Vitest ([tests/](tests)). The route tests need a throwaway Postgres on this machine and are skipped without one: set `TEST_DATABASE_URL` as shown in [tests/database.ts](tests/database.ts). After a build, `TEST_BUILD=1` (with the database) also starts the built site and reads every page. CI runs them all.
- `npx vitest run tests/work.test.ts -t "part of a test name"` — one file, or one test in it

Setup: copy `.env.example` to `.env.local` and fill in `DATABASE_URL`, `ADMIN_PASSWORD` (signs the session, 8+ characters), `ADMIN_PORTRAIT_PIN` (five digits, what the owner types) and `AI_GATEWAY_API_KEY`.

## Architecture

Dark-only portfolio (no light mode, no theme toggle) in three languages, plus an owner-only admin. English lives at `/`, French under `/fr`, Arabic (RTL) under `/ar`; every public page exists in all three.

**Root layouts.** `src/app/(en)`, `src/app/fr`, `src/app/ar` and `src/app/admin` each have their own root layout, so `<html lang dir>` is right in the first response. There is no `src/app/layout.tsx`. Moving between them is a full page load. Unknown URLs render [global-not-found.tsx](src/app/global-not-found.tsx).

**Public pages**
- [src/components/home/](src/components/home) — the home page. `home-page.tsx` and `sections.tsx` are server components; `shell.tsx` (navbar, reveals, tracking) and `chat.tsx` (`Ask Ouss`) are the client parts.
- [src/components/study-page.tsx](src/components/study-page.tsx) — project pages. Projects without a write-up show their summary and media. [privacy-page.tsx](src/components/privacy-page.tsx), [site-document.tsx](src/components/site-document.tsx) (shared `<html>`), [contact-button.tsx](src/components/contact-button.tsx) (message popup).
- [src/app/portfolio2.css](src/app/portfolio2.css) — shared styling; [study.css](src/app/study.css) for project and privacy pages. Every `.band` is `100svh - --peek` tall so the next section peeks in.
- [src/components/hero-lean.ts](src/components/hero-lean.ts) — the hero follows the mouse a few pixels, and nothing on the page follows the scroll: the owner wants plain scrolling, no parallax or pinned sections. The hero photo is two layers in `public/hero/`, cut from `ouss-office.png` by `scripts/hero/layers.py`; the PIN dialog follows the face in the front one.
- [src/components/loop-video.tsx](src/components/loop-video.tsx) — muted auto-playing video that crossfades two copies for a seamless loop; plays only when visible and never under reduced motion. The home page's four smaller cards pass `hover`: one plays at a time, the card last hovered or focused, or nearest mid-screen on touch ([hover-play.ts](src/components/hover-play.ts)).
- [src/components/reel-stage.tsx](src/components/reel-stage.tsx) — the stage both WebGL reels share: scene tabs, autoplay, dragging, taps, pause. [reel-gl.ts](src/components/reel-gl.ts) has their common GLSL and helpers.
- [src/components/services-stage.tsx](src/components/services-stage.tsx) — interactive WebGL services reel, the default tab of `#skills` ([skills-tabs.tsx](src/components/home/skills-tabs.tsx); the other tab holds the five `skillLayers` columns). It draws on a transparent canvas over the section background (scene tabs, autoplay until someone interacts, pause). [services-scene.ts](src/components/services-scene.ts) is the raw WebGL renderer (no library, loaded only when near the viewport); [services-shapes.ts](src/components/services-shapes.ts) builds the five point clouds, caption anchors and the lime signal's path. Without WebGL the copy and tabs still work.
- [src/components/passions-stage.tsx](src/components/passions-stage.tsx) — the `#about` reel: a photo of the owner at home, then music, basketball, gaming, coding and books. [passions-shapes.ts](src/components/passions-shapes.ts) builds the colored point clouds and marks their moving parts; [passions-scene.ts](src/components/passions-scene.ts) moves them, fades the real photo over its particles, and runs one action per scene. Strings sound ([guitar.ts](src/components/guitar.ts)) only when the site's sound is on.
- [src/components/sound.tsx](src/components/sound.tsx) — `SoundProvider` and `SoundButton` (navbar). `/everything.mp3` plays only after someone turns sound on; the choice is remembered in localStorage (`p2-sound`).

**Content**
- [src/lib/portfolio.ts](src/lib/portfolio.ts) (profile, projects, jobs, education, skills), [case-studies.ts](src/lib/case-studies.ts) and [translations.ts](src/lib/translations.ts) (interface text) are the built-in content, each with French and Arabic. Tests fail if a translation is missing or shaped differently.
- [src/lib/site-content.ts](src/lib/site-content.ts) lays entries published from `/admin/content` over the built-in ones. Pages and the chat read `siteContent()`, never `portfolio.ts` directly. Publishing calls `revalidatePath("/", "layout")`; pages also refresh hourly. Don't set `dynamicParams = false` on the project pages: publishing would then turn them into 404s.
- Link previews in `public/og/` come from `scripts/og/gen.py`. Rerun it when a project's title or poster changes.

**Admin** (`/admin`, opened with the portrait PIN): Home (what needs attention), Projects, Fitness, Messages, Analytics, Outreach, Ask Ouss, Alerts, Content, and `/admin/visitors/[id]`. Queries shared between pages are in [admin-data.ts](src/lib/admin-data.ts). Every admin page and API route checks the session itself.

Routes under `/api/admin` start with `guard()` from [admin-api.ts](src/lib/admin-api.ts), which returns the database or the error response to send back (the older `cms` ones call `isCmsAdmin()` instead); `readBody()` and `text()` there and `asUuid()` in [request.ts](src/lib/request.ts) check the input. Count days with `dayKey()` from [timezone.ts](src/lib/timezone.ts) (`ADMIN_TZ`, default Africa/Algiers), never the server's own date. Visitor statistics leave out the owner's browsers with `notOwner()` from [owner.ts](src/lib/owner.ts).

The sidebar is [sidebar.tsx](src/app/admin/sidebar.tsx) with [sidebar.css](src/app/admin/sidebar.css): on phones a slim bar with a drawer (a popover), from 781px a sidebar that folds to a 64px icon rail, remembered in the `admin-side` cookie. The timer chip is mounted once and restyled for each, because it ends focus rounds.

Dropdowns, dates and times in the admin are [fields.tsx](src/app/admin/fields.tsx) (`Select`, `DateField`, `TimeField`), never the browser's own: the owner asked for better ones. They follow the page's colour tokens and also work inside a plain form with `name`.

**Phones** (780px and under; the owner uses the admin there about 40% of the time) — [phone.tsx](src/app/admin/phone.tsx) holds the pieces only a phone shows: `Sheet` (a form over the whole screen), `More` (spare actions behind "⋯") and `Views` (a long page as tabs, kept in the address's hash). From 781px up they are `display: contents`, so what they hold stands in the page and is written once. Styles are in [phone.css](src/app/admin/phone.css) and [projects/phone.css](src/app/admin/projects/phone.css). Keep targets 44px tall and field text at 16px. On a project page the timer bar stays in view and `SideTabs` makes the pane beside it the first tab. The warrior is a still picture on phones, as the owner asked.

**Projects** ([src/app/admin/projects/](src/app/admin/projects)) — a private workspace, separate from the portfolio's projects. One row at the top of every page ([bar.tsx](src/app/admin/projects/bar.tsx)): a small tab per project ([switcher.tsx](src/app/admin/projects/switcher.tsx)), then Time (time sheet, CSV, print) and Devis. `/admin/projects` redirects to the desk of the project the timer is on, else the last one worked on. The owner wants few clicks and little height: from 1180×640 up, each of these pages fits one screen (`.wk-one` in theme.css) and only its panes scroll. The desk has the timer as a bar across the page ([desk.tsx](src/app/admin/projects/[id]/desk.tsx)), which grows while a session is on and shows the task, its time against the estimate, where the owner left off and the next task; below it, the tasks beside a panel of tabs ([side-tabs.tsx](src/app/admin/projects/side-tabs.tsx): notes, milestones, time, GitHub, AI update, devis, edit). Keys ([keys.ts](src/app/admin/projects/keys.ts)): N new task, Space start or pause, 1-9 switch project. "Done, start next" starts a new session, because a session's time all goes to one task. Put new features in a pane or a pop-up, not below the board.
- Addresses use slugs, never ids. A project's is stored (`work_projects.slug`, made by a trigger in `db/06.sql`) and stays after a rename. A devis uses its number and a visitor `name-<first 8 of the id>`, both from [slugs.ts](src/lib/slugs.ts). Old id addresses redirect.
- [work.ts](src/lib/work.ts) and [quote.ts](src/lib/quote.ts) hold the types, time, money and French/English wording shared by server and browser. Reads are in [work-data.ts](src/lib/work-data.ts) and [quote-data.ts](src/lib/quote-data.ts), prompts in [work-ai.ts](src/lib/work-ai.ts) (a plan holds at most `MAX_TASKS`, only what the brief needs), writes in `/api/admin/work/*`.
- One timer at a time: it is the `work_entries` row without `ended_at`, enforced by a unique index. Always count time with the SQL function `work_seconds()`, which leaves out pauses and caps focus rounds. [timer.tsx](src/app/admin/projects/timer.tsx) only counts on from the server's figure; its chip in the sidebar ends focus rounds on every admin page.
- A devis keeps its texts in both languages and prints through [quote-pdf.ts](src/lib/quote-pdf.ts) (pdf-lib standard fonts, so no Arabic).
- `vercel.json` runs [reminders.ts](src/lib/reminders.ts) every half hour through a private function (Vercel Schedules). Reminders are alerts of kind `work`.
- `GITHUB_TOKEN` (optional, read-only) is needed for private repositories only.
- Look: two styles, Warrior Within (default, id `sand`) and Max Payne (id `noir`), switched at the top right of every projects page. [theme.tsx](src/app/admin/projects/theme.tsx) loads the fonts and reads the `work-style` cookie (its path is `/admin/projects`); [switch.tsx](src/app/admin/projects/switch.tsx) wraps the page in `.wk-hall[data-style]` and holds the switch, which only changes that attribute, so timer, music and typed text carry on. Names and cookie are in [styles.ts](src/app/admin/projects/styles.ts).
- [theme.css](src/app/admin/projects/theme.css) is what both styles share; [sand.css](src/app/admin/projects/sand.css) and [noir.css](src/app/admin/projects/noir.css) each set their own colours and SVG shapes. All of it is scoped to `.wk-hall` and `@media screen` (plus the music panel and the sidebar's timer, reached with `.adm:has(.wk-hall[data-style])`), so the rest of the sidebar, the rest of the admin and the printed time sheet keep the normal style. The display fonts are files in [fonts/](src/app/admin/projects/fonts), not `next/font/google`, which Turbopack couldn't resolve for Grenze; one needs tabular figures of equal height for the clock.
- Behind every projects page an original warrior lives in raw WebGL: a desert prince with two blades, or a gunman in a long coat. [warrior-scene.ts](src/app/admin/projects/warrior-scene.ts) draws the weather and the figure, [warrior-body.ts](src/app/admin/projects/warrior-body.ts) holds the stances, scripts and cloth, and [warrior.tsx](src/app/admin/projects/warrior.tsx) loads it when the page is idle. It reads the page: it fights while `.wk-chip` shows a running timer, kneels when paused or on a break, and strikes when a `.wk-task` is ticked or `work:done` is dispatched on `window`. Panels are slightly see-through for it (end of sand.css and noir.css). Reduced motion gets a still picture; print and no WebGL get none.
- [hourglass.tsx](src/app/admin/projects/[id]/hourglass.tsx) runs the timer's sand from the time worked; [glass-sand.tsx](src/app/admin/projects/[id]/glass-sand.tsx) and [glass-noir.tsx](src/app/admin/projects/[id]/glass-noir.tsx) draw it, on the geometry in [glass.ts](src/app/admin/projects/[id]/glass.ts).
- Sound: [sounds.ts](src/app/admin/projects/sounds.ts) holds the music (YouTube IFrame Player), the clip when a session ends and the chime. `useTimer()` calls `follow()` at the click, before the server answers. [player.tsx](src/app/admin/projects/player.tsx) is mounted in the admin layout so it survives page changes; one tab plays at a time. It is a bar stuck to the bottom of the screen: `--mp` in [player.css](src/app/admin/projects/player.css) is its height, and everything sized by the screen subtracts it. The owner wants no video: YouTube's iframe is kept out of sight in `.mp-source` and must stay in the DOM to play. On other admin pages the bar and the timer are plain. The clip is uploaded on the Projects page, kept in `work_sounds` and served by `/api/admin/work/clip`; never put it in `public/` or in git.

**Fitness** ([src/app/admin/fitness/](src/app/admin/fitness)) — the owner's gym and basketball log at `/admin/fitness`. One page, read once by [fitness-data.ts](src/lib/fitness-data.ts); [app.tsx](src/app/admin/fitness/app.tsx) has six tabs (`?tab=`): Today, Week, Drills, Progress, Games, Coach. Every change goes through `act()`, which shows it at once, sends it and refreshes.
- [fitness.ts](src/lib/fitness.ts) holds what needs no database: the built-in week per goal, the drills, records (Epley, up to 12 reps), jump tests and `cleanWeek()`, which every week passes through, the coach's included. Tables are in `db/07.sql`; `fit_plan` stays empty until the owner saves a week.
- The owner chose no set-by-set logger, rest timer or shot chart. Today takes one line per exercise (sets × reps, weight), which is what feeds Progress.
- The coach ([fitness-ai.ts](src/lib/fitness-ai.ts)) only proposes a week; the programme changes when the owner takes it. A week with heavy legs the day before a game is refused.
- Look: a page of 90s basketball manga with original content only: the player (number 16), the team Sirocco and the rooftop court above the bay of Algiers are invented. Don't add characters, uniforms, logos or scenes from an existing series. Each tab has its own paper tint. From 1000×560 up the page fits the screen and only the paper scrolls.
- The splash panel is raw WebGL 2: [player.ts](src/app/admin/fitness/player.ts) has the skeleton, the looping stances and the one-off moves with their cameras; [scene.ts](src/app/admin/fitness/scene.ts) draws them (one instanced call for every limb, ink outlines, halftone, and the court and sky in one shader). A tick plays `pump`, a finished session or a record `dunk`, a click on the panel `shot`. Reduced motion gets a still picture; without WebGL 2 there is a painted sky.

**Email and AI** — Messages has a composer ([composer.tsx](src/app/admin/messages/composer.tsx)) that turns rough notes into an email ([email-draft.ts](src/lib/email-draft.ts) holds the prompt) and sends it from the owner's Gmail ([gmail.ts](src/lib/gmail.ts), needs `GMAIL_USER` and `GMAIL_APP_PASSWORD`). Alerts use Gmail too, or Resend without it. [email-template.ts](src/lib/email-template.ts) lays out both kinds of email and holds the signature, in three languages; the composer shows it and can leave it out. Its picture is `public/email/portrait.png`, loaded from the live site. Model calls go through [ai.ts](src/lib/ai.ts). A sent reply isn't stored: Gmail keeps the copy.

**Data** — Postgres through [database.ts](src/lib/database.ts); the schema is `db/*.sql`. `scripts/apply-admin-migration.mjs` applies 04 to 07 and is safe to rerun; add a new file to its list. The tests build their database from every file in `db/`, in name order. [track.ts](src/lib/track.ts) sends visits to `/api/track`; it is off on localhost, for the owner, and for anyone who opts out on the privacy page. Automatic deletion ([retention.ts](src/lib/retention.ts)) is off until it is switched on in Alerts, and the privacy page states which.

[src/lib/i18n.ts](src/lib/i18n.ts) holds the site URL (`https://oussamabenberkane.com`), language paths and alternates.

`public/everything.mp3` is a trimmed loop of the source track, cut from 0:34.8 (where the vocal enters). The full-length `public/music.mp3` is git-ignored on purpose; re-cut with ffmpeg if the start point needs to move.

## Conventions

- Path alias `@/*` → `./src/*` (see [tsconfig.json](tsconfig.json)). TypeScript `strict: true`.
- Fonts: Geist via `next/font/google` in site-document.tsx (`--p2-sans`); headings use Georgia.
- Motion on the public pages is CSS, except the two WebGL reels, the hero's mouse lean and the portrait's warp (reveals use `[data-reveal]` + an IntersectionObserver); `prefers-reduced-motion` disables auto-play video, reveals and loops.
