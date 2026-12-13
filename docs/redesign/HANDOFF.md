# Cinematic redesign: handoff

Audience: the next engineer or agent who builds this. **Use the `frontend-design` skill (`frontend-design:frontend-design`) before writing any UI**, and follow its plan, review, build, critique loop. Read `CLAUDE.md` and `AGENTS.md` first. This is Next.js 16 and React 19 with breaking changes, so read the relevant guide in `node_modules/next/dist/docs/` before coding.

## 1. The brief (from the owner)

Redesign https://oussamabenberkane.com (repo `oussamabenberkane/oussthecodeguy`) as a cinematic dark experience.

- Treat the two screenshots as **strict visual specs**, not inspiration: layout, typography, colour, spacing, proportions, hierarchy, lighting, backgrounds, nav, project cards. Do not settle for an approximation. Compare against them visually and iterate.
- Use the owner's portrait (`reference/3-portrait.png`): keep the face identical, remove the background, blend it into the scene.
- Create the needed visual assets, animation and interactive engineering. Extend the identity to every other section and page where no reference exists.
- **Preserve:** the Ask Ouss AI assistant, integrations (Supabase analytics, `/admin`, `/api/chat`, `/api/track`), multilingual support, RTL, adaptive light and dark themes.
- Prioritise responsiveness, performance, accessibility, SEO and maintainability.
- Build, test and verify across devices, then **push directly to `main` with no PR**.

Reference images in this folder:

| File | What it is |
|---|---|
| `reference/1-desktop.png` | 1672x941 desktop hero, stats strip, "Products I've Built" row, "Beyond Code" cards |
| `reference/2-mobile.png` | 941x1672 mobile hero, interest strip, "Featured work" card, floating bottom tab bar |
| `reference/3-portrait.png` | 1122x1402 owner portrait on black. Use this for the person. |

## 2. Owner decisions (answered in session)

| Question | Decision |
|---|---|
| Facts that conflict with the mockup | **Use CV-backed facts** (see section 4) |
| Artwork method | "Generate with OpenAI key", **but the key does not exist** (see section 3). Fallback chosen by me: code-built scene plus locally upscaled crops. Ask the owner for a key if you want generated art. |
| Languages | **EN + FR + AR**, separate URLs (`/`, `/fr`, `/ar`), true RTL for Arabic. Flag the FR and AR copy for owner proofreading. |
| Theme | **Follow the device** (`prefers-color-scheme`), with the moon button as an override that is remembered. The mockups are dark only, so design a daylight sibling of the same scene (see section 7). |

## 3. State of the work and blockers

**No site code has been changed.** Everything so far was investigation. The only working-tree change was the user's own `.gitignore` edit (playwright entries).

Findings that matter:

1. **There is no `OPENAI_API_KEY`.** `.env.local` has only `MISTRAL_API_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` and `ADMIN_PASSWORD`. `OPENAI_API_KEY` exists only as a placeholder in `.env.example`. The chat route actually uses Vercel AI Gateway (`AI_GATEWAY_API_KEY` or OIDC, model `openai/gpt-oss-120b`), and production reports `has_api_key: true`. Generated art needs a key from the owner. Never print or commit secrets.
2. **A blocked step.** I tried to download and run `realesrgan-ncnn-vulkan` (a GitHub release binary) to upscale the card crops 4x, plus a `rembg` matte (`birefnet-portrait`) of the portrait. The auto-mode classifier denied the combined command. Re-run these only with the owner's approval, or pick another route: `rembg` alone for the matte, and `sharp` or Pillow Lanczos plus a dark gradient overlay for the card crops, which are decorative backgrounds. A Python venv with `rembg`, `onnxruntime` and `pillow` was already built in the session scratchpad (ephemeral, rebuild it if needed).
3. **The mockup contradicts the repo and CV.** Do not copy these claims (see section 4).
4. Repo state: branch `main`, remote `origin` = `github.com/oussamabenberkane/oussthecodeguy`. `public/` is about 25 MB, so keep new assets lean (AVIF/WebP, under about 300 KB each, `next/image`). The repo lives in OneDrive, so wipe `.next` if the Turbopack cache corrupts (see memory notes).

## 4. Content mapping: CV-backed facts only

| Mockup says | Ship instead | Source |
|---|---|---|
| "4+ Major Products" | `9` products shipped (or "5+ production platforms") | `projects` in `src/lib/portfolio.ts` |
| "10k+ Votes Processed" | **Drop. No source.** Use `1,000+ lawyers served` (Barreau de Béjaïa) | CV, `portfolio.ts` |
| "100-170 Concurrent Users" | `100+ concurrent users` | CV, Voteer |
| "6+ Years of Experience" | `4 years` (first role Nov 2023, so say "3+" until Nov 2026 is behind you, and compute it from the date) | `experience[]` |
| Basketball "club vice-president" | `Board member, Soummam Basketball Club` | CV volunteer |
| SILA and EimaraCo tagged "Laravel" | `Next.js`, `PostgreSQL`, `Redis` | `portfolio.ts` |
| FlowZone card | Real project, repo `oussamabenberkane/flowzone` at `../flowzone`. Add it to `projects` as an index entry and describe it truthfully from its README (calm ADHD-friendly task app, optional AI). | sibling repo |
| Music card ("Guitar, singing") | Not in the CV. **Confirm with the owner** before shipping, or ship it as a placeholder tagged TODO. | none |
| Hero copy | "Engineering ideas into reality." / "I'm Oussama Benberkane. I build intelligent products and scalable systems at the intersection of software, cloud and AI." | mockup (fine) |
| Role chip | "Software Engineer & Product Builder" | mockup (fine) |

Keep `testimonials` unrendered. They are fabricated placeholders (see `src/lib/chat-context.ts` and the memory note). The Ask Ouss system prompt is built from `portfolio.ts`, so update content there and the bot follows. Do not fabricate screenshots or metrics.

## 5. Measured design spec (from `reference/1-desktop.png`, 1672x941)

Sampled colours:

| Use | Value |
|---|---|
| Page background | `#020711` to `#040D1C` (near-black navy, never pure black) |
| Primary blue (button, headline accent) | `#0755FD` to `#0971F5` |
| Light blue (links, icons, "View all projects") | about `#49AFDC` and `#4DA3FF` |
| Text | off-white `#F2F4F8`, muted `#A8B3C7` |
| Warm accent (Basketball, Music icons, sunset rim) | amber `#F59A23` |

Typography (identify and match closely):

- **Display:** high-contrast transitional serif, tight leading (about 0.92), "reality." in blue. Candidates on Google Fonts: Source Serif 4, Newsreader, Gelasio, Playfair Display. Test them against the screenshot at 1672 px: headline cap height is about 70 px, so about 76 px font size.
- **Body and UI:** geometric sans similar to Inter or Geist. Card titles are semibold.
- **Mono:** Geist Mono or JetBrains Mono for the role chip, hero paragraph, stat labels and card captions. The chip is tracked-out caps; stat labels are sentence case.
- Handwritten script for "Beyond Code" (for example Caveat or Kalam) with a hand-drawn arrow.

Layout (desktop):

- Floating translucent nav at the top: `ob.` logo (white with blue dot) + divider + "OUSSAMA / BENBERKANE" mono, centre pills (Home active = blue outline pill with glow, Work, Engineering, About, AI), right: language dropdown (globe, EN, chevron), round moon button, "Contact ↗" outline pill.
- Hero left column about 40% width: corner-bracket chip, 3-line headline, 3-line mono paragraph, two pills (solid blue "Explore my work ↗" with glow, outline "Ask my AI" with sparkle icon).
- Hero right: the person at about 60% of frame height, three-quarter profile looking up, behind him a **blueprint glass house** (glowing blue wireframe cuboids over a dark mountain with low cloud) and sunset-rimmed snowy peaks on the right. A glass "code card" (`</>`, Backend / Cloud / AI / Product, blue progress bar) floats top-right, tilted about -6 degrees.
- Stats strip: four items (icon, number, label) separated by hairlines, across the full width below the hero, with a faint blue line above.
- Section: bracket chip "SELECTED WORK", serif H2 "Products I've Built", then 4 glass cards (Voteer, SILA, EimaraCo, FlowZone), each with icon, name, 3-line description, tag pills, a circular arrow button at bottom-right, and a themed photo bleeding in from the right behind a dark gradient. "View all projects →" on the right. A vertical hairline, then "Beyond Code" column with two horizontal cards (Basketball with hoop, Music with guitar).
- Cards: radius about 14-16 px, 1 px translucent blue border, blurred glass fill, soft inner glow.

Mobile (`reference/2-mobile.png`): sticky header (logo + name, EN, moon, hamburger), headline overlapping the portrait inside a glowing ring arc, wireframe mountain range under him, two CTAs side by side, three-item interest strip (Basketball / Teamwork, Music / Creativity, Building / Products), "Real products, real impact." with "View all", a Voteer card, and a **floating pill tab bar** (Home, Work, Lab, About; Home active with underline glow). Map "Lab" to a real section (for example AI / Ask) rather than inventing one.

## 6. Architecture plan

- **i18n (Next 16):** read `node_modules/next/dist/docs/01-app/02-guides/internationalization.md`. Next 16 uses **`proxy.ts`** (not `middleware.ts`). Move the public page to `src/app/[lang]/` with `[lang]/layout.tsx` as the root layout (`<html lang dir>`), `generateStaticParams` for `en | fr | ar`, `hasLocale` + `notFound()`, and dictionaries under `src/lib/i18n/` (`en.ts`, `fr.ts`, `ar.ts`) loaded server-side. `/admin` and `/api/*` stay outside `[lang]`, so they need their own root layout (multiple root layouts), and `proxy.ts` must skip `/admin`, `/api`, `_next` and file paths. Redirect `/` by `Accept-Language` only if the owner wants it; otherwise serve English at `/` and use `hreflang` alternates plus localized metadata and `canonical` per locale. Add `sitemap.ts` and `robots.ts`.
- **RTL:** use CSS logical properties (`margin-inline`, `inset-inline`, `text-align: start`) everywhere, mirror directional icons (arrows ↗ stay, chevrons flip), and use an Arabic face (Noto Naskh Arabic or IBM Plex Sans Arabic) via `next/font` for `ar`. The mono-spaced Latin labels stay LTR inside RTL (`unicode-bidi`).
- **Theme:** `data-theme` on `<html>` set by an inline script **before paint** (see `preventing-flash-before-hydration.md`). Default is `prefers-color-scheme`, override saved in `localStorage` (use a key in the existing `ouss-portfolio-*` convention). Tokens are CSS variables; the dark set is the mockup palette above.
- **Components:** split the 650-line `src/app/page.tsx` into server components with small client islands (nav, theme toggle, language menu, Clip/video, Ask dialog, scroll effects). Keep `AskDialog`, `initTracking`/`trackSection`, `getTrackIds`, the `/admin` footer link and the CV EN/FR download links working. Track new section ids in `SECTIONS`.
- **Existing content:** the three feature spreads (Wedey, Voteer, Orkestra) with clips, the index, career ledger, profile and contact remain. Restyle them into the cinematic system. Do not delete real content.
- **Fonts:** `next/font/google`, subset by locale. Reuse the existing `--f-display`, `--f-body`, `--f-mono` variable names or update `CLAUDE.md`.
- **Update docs:** `CLAUDE.md` architecture notes must match the new structure.

## 7. Visual assets

- **Portrait:** matte `reference/3-portrait.png` (already on black; the hoodie edge fades into black at the bottom). Produce a transparent WebP/AVIF at 1x and 2x. Keep the blue rim light and blend with a gradient mask at the base into the mountains and fog. **Do not alter his face.** The old `public/ouss*.png` files are a different photo (desk selfie); keep them only if still referenced.
- **Hero scene (build in code):** layered SVG or canvas: dark mountain silhouette, glowing wireframe house (isometric line art with per-edge glow and window light in amber), drifting fog layers, sunset-lit peaks on the right, subtle parallax on pointer move, a slow edge-light pulse. Respect `prefers-reduced-motion` (static scene). Keep it lightweight (no heavy WebGL unless it stays under a small bundle budget).
- **Daylight theme:** same composition with a pale dawn palette: ink-blue wireframe on a misty light-blue-grey background, warm peach sun glow replacing the amber, the portrait with a soft shadow instead of a rim light.
- **Card photos** (Voteer crowd, SILA dashboard, EimaraCo building, FlowZone river, hoop, guitar): crop from `reference/1-desktop.png` (card boxes: Voteer 110,722-390,899; SILA 403,722-672,899; EimaraCo 686,722-953,899; FlowZone 967,722-1231,899; hoop 1285,672-1581,779; guitar 1285,793-1581,899), upscale, then mask with a dark-to-transparent gradient. They are small, so keep them as soft backdrops. Better: replace with real project screenshots or generated art when a key is available. Never present a made-up screenshot as a real product screenshot.
- **OG image:** `layout.tsx` references `/og.png` but the file does not exist. Create a 1200x630 card from the hero. Also fix `themeColor` to the new palette.

## 8. Verification checklist (do all before pushing)

1. `npm run lint` and `npm run build` pass (Next 16.2.x).
2. Screenshot the live dev server at 1672x941 and 941x1672 (and 390, 768, 1280, 1920) with Playwright and put them **next to the reference images**. Iterate until the hero, stats strip and card row match in position, scale and colour. List the remaining differences honestly.
3. Both themes, with `prefers-color-scheme` emulation and the toggle. No flash on load.
4. `/`, `/fr`, `/ar`: translated content, `dir="rtl"` on `/ar`, nothing overflows, mirrored layout looks designed rather than flipped by accident.
5. Accessibility: keyboard order, visible focus, dialog focus trap (native `<dialog>` in Ask), contrast of muted text on the navy (target 4.5:1), alt text, reduced-motion path, `aria-current` on nav, the language menu and theme toggle are real buttons with labels.
6. Performance: LCP image `priority`, AVIF/WebP, video `preload="none"`, no layout shift, check Lighthouse mobile.
7. SEO: localized title and description, `hreflang`, canonical, JSON-LD `Person`, sitemap, robots, valid OG image.
8. Functionality: Ask Ouss sends and receives (`/api/chat`), analytics still posts (`/api/track`, off on localhost), `/admin` still loads, CV EN/FR downloads work.
9. Then commit and **push to `main` directly (no PR)**. The repo's recent commits use plain imperative messages.

## 9. Design guidance to keep (from the frontend-design skill)

- Spend boldness in one place: the hero scene and portrait. Keep the rest quiet and disciplined.
- Avoid the generic tells: identical SaaS cards with one radius and one shadow, tracked-out all-caps eyebrow above every heading, numbered markers when the content is not a sequence, scattered fade-up-on-scroll on every section. The mockup itself uses bracket chips and glass cards, so use them as specified but do not multiply them.
- Motion: one orchestrated load sequence (headline, portrait rise, scene light-up), plus motion that answers input (hover, open). No scroll-triggered motion everywhere.
- Copy is design: sentence case, plain verbs, specific over clever.

## 10. Open questions for the owner

1. Do you have an image-generation key (OpenAI or other) to authorise for artwork? If yes, put it in `.env.local` as `OPENAI_API_KEY` (never in the repo).
2. Is the Music (guitar, singing) card true and wanted?
3. Should `/` auto-redirect by browser language, or always show English?
4. Who proofreads the French and Arabic?
5. Is "Lab" in the mobile tab bar meant to be the AI / Ask section?
