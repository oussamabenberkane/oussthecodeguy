# Portfolio 2 — implementation ledger

## Audit baseline (2026-12-13)
- Existing project: Next.js 16 / React 19 / Tailwind 4, Next App Router.
- Existing product surfaces: public portfolio, **/admin** analytics dashboard, **/api/chat**, **/api/track**, and two CV language variants.
- Public assets: real portrait, approved-by-existing-site project poster images and clips, existing PDFs.
- Current homepage was a magazine profile. It is replaced **only on this feature branch**.
- No database or authentication migration is attempted in the redesign branch.

## Specialist workstreams (8 roles)
1. **Creative direction & visual design** — cinematic engineering identity, dark and light palettes, responsive typography and layouts.
2. **Frontend engineering** — App Router routes, accessible interaction, progressive enhancement.
3. **Motion / technical visualization** — lightweight canvas network, motion reduction, skip-able intro, optional synth ambience.
4. **Content & editorial** — project narratives with explicit evidence confidence; anonymize sensitive details.
5. **Internationalization** — English/French/Arabic UI, RTL, plan for localized case studies and route-based SEO.
6. **AI / security** — grounded assistant, server-side limits, injection refusal, provider cost controls, PII policy.
7. **SEO / performance / accessibility** — crawlable cases, robots/sitemap, image dimensions, contrast, LCP and keyboard audit.
8. **QA / release** — browser matrix, tests, CI, preview before production sign-off.

These are responsibility tracks, not a claim that eight autonomous agents were executed.

## Implemented in this branch
- New cinematic homepage with custom network canvas + static reduced-motion fallback.
- Adaptive dark/light themes with explicit preference control; locale selector and document RTL direction.
- Responsive floating navigation; selected project previews, detailed case-study routes, diagram-style architecture overviews.
- Intro with skip action; soundscape opt-in only and off by default.
- Existing Ask Ouss AI API reused through a new companion UI.
- Career, education, personal story, contact, CV, social links.
- Sitemap, robots policy, Github Actions build/typecheck/lint workflow.
- Existing admin, analytics ingestion, chat API and source content left intact to preserve deployed functionality.

## Evidence rules / approval gates
- Existing portfolio content and assets are *source material*, not independent proof of every statement.
- Public metrics such as tenant counts, customer totals, legal compliance, dates and status must be approved before highlighting.
- Existing `src/lib/portfolio.ts` has **fabricated testimonial placeholders**. They remain unused and must be removed from canonical data before any testimonial feature is published.
- Case-study architecture diagrams are *illustrative*, not network/topology disclosures.
- Clients' internal code, detailed architecture, company data and screenshots require explicit authorization before publishing.
- The public résumé and employment chronology need human review for consistency before production.
- No deployment, merge, or production branch mutation is authorized by this work.

## Open work / genuine production acceptance gates
### Engineering
- Run `npm ci && npm run lint && npx tsc --noEmit && npm run build` in clean CI; fix all failures.
- Use Playwright or Browser to review home + every case study at 390, 768, 1440 px.
- Run tests on Safari/WebKit, Firefox and Chromium; keyboard, touch and focus-trapping of AI companion.
- For a fully localized release, translate and review case-study long-form and professional role descriptions and add locale-specific routes, `hreflang` and metadata (the current locale choice is client-side).
- Add structured data (Person / CreativeWork), social card image, redirect strategy and SEO validation.
- Replace illustrative case-study diagrams with approved technical diagrams and add verified engineering detail.
### AI, analytics & security
- Keep untrusted content out of assistant instructions, audit answers in EN/FR/AR, test injection and exfiltration attempts.
- Replace instance-local rate limiting for chat/admin with persistent, trusted-edge keyed rate limiting (e.g. Redis) and enforce requests/day cost quotas.
- Audit `x-forwarded-for` proxy trust, request body caps, origin checks, CSRF boundaries and provider token limits.
- Introduce a transparent visitor privacy notice for first-party tracking and chatbot log retention; minimize data retention and add deletion control.
- Vet exact service role permissions and administrative dashboard access.
### Design / acceptance
- Web Vitals targets: LCP < 2.5 s, CLS < .1, INP < 200 ms on representative mid-tier mobile conditions, tested not assumed.
- WCAG 2.2 AA keyboard and contrast checks, 200% zoom, RTL punctuation and reduced motion.
- All hero copy/links usable with JavaScript disabled as much as the client-heavy design allows; consider server-rendered shell.
- Audit licensed asset usage and confirm each employer/project claim with the owner.
- Manual cross-browser screenshot review before any approval to merge.

## Release
Only deploy a reviewed preview branch, verify rollback and test the protected production endpoints. **Never merge or deploy to production without explicit user approval.**
