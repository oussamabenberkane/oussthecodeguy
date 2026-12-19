# Portfolio images

The homepage and social previews use public/ouss-office.png (1672 x 941). The About section uses public/ouss-basketball.png (1536 x 1024).

The two feature panels use [Sila’s residential image](https://sila.globalimmobejaia.com/landing/assistant.webp) and [EimaraCo’s network illustration](https://eimaraco.com/images/hero_network_map_hd.jpg). Local copies are in public/projects. The corresponding project pages use screenshots of the actual sites.

FlowZone and MyStay also use screenshots from the portfolio links. Esprit Livre uses el.png. The other five projects use the original posters and MP4 demos. Project media paths live in src/lib/portfolio.ts.

## Release checks

Run npm ci, npm run lint, npx tsc --noEmit, npm run build, npm run start.
Verify /, /fr, /ar, project pages, theme, mobile navigation, keyboard focus, reduced motion, chat, analytics and admin. Check at 360, 390, 768, 1024 and 1440 CSS pixels. Verify the sitemap and metadata. Confirm live deployment separately from GitHub commits.
