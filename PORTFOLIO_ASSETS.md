# Portfolio images

The homepage uses the original desk portrait at public/ouss.png and the illustrated portrait at public/ouss-animated.png. The desk portrait also appears in social sharing metadata.

The two feature panels use [Sila’s residential image](https://sila.globalimmobejaia.com/landing/assistant.webp) and [EimaraCo’s network illustration](https://eimaraco.com/images/hero_network_map_hd.jpg). Local copies are in public/projects. The corresponding project pages use screenshots of the actual sites.

FlowZone and MyStay also use screenshots from the portfolio links. Esprit Livre uses el.png. The other five projects use the original posters and MP4 demos. Project media paths live in src/lib/portfolio.ts.

## Optional photo prompts

- Hero — Use the supplied desk portrait as the identity reference. Wide editorial photograph, subject on the right, deep navy shadows on the left, soft window light, natural skin texture, 16:9, no text.
- About — Use the same face reference. Candid portrait on an outdoor basketball court in Béjaïa at dusk, ball in hand, coastal hills behind, documentary photography, 3:2, no text.

## Release checks

Run npm ci, npm run lint, npx tsc --noEmit, npm run build, npm run start.
Verify /, /fr, /ar, project pages, theme, mobile navigation, keyboard focus, reduced motion, chat, analytics and admin. Check at 360, 390, 768, 1024 and 1440 CSS pixels. Verify the sitemap and metadata. Confirm live deployment separately from GitHub commits.
