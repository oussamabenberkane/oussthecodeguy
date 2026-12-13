# Portfolio asset replacement

The temporary SVGs live in public/portfolio-assets. Replace them with your own images, then update the references below to match the actual extension. Do not rename PNG bytes to .svg.

| Asset | Suggested size | Final format | References |
| --- | --- | --- | --- |
| hero-portrait | 900 x 1000 | transparent PNG | src/app/portfolio2.tsx (hero and about) |
| hero-background | 1600 x 900 | WebP | src/app/portfolio2.css |
| flowzone | 1280 x 720 | WebP | src/lib/portfolio.ts |
| basketball | 640 x 360 | WebP | src/app/portfolio2.tsx |
| music | 640 x 360 | WebP | src/app/portfolio2.tsx |

The wireframe overlay is public/engineering-landscape.svg. Replace separately if desired. Update portrait alt text after replacing the placeholder. Social sharing uses public/ouss.png; update metadata if replacing that asset.

## Release checks

Run npm ci, npm run lint, npx tsc --noEmit, npm run build, npm run start.
Verify /, /fr, /ar, project pages, theme, mobile navigation, keyboard focus, reduced motion, chat, analytics and admin. Check at 360, 390, 768, 1024 and 1440 CSS pixels. Verify the sitemap and metadata. Confirm live deployment separately from GitHub commits.

The placeholders and illustrative architecture diagrams are not final artwork or verified production infrastructure. Case studies are currently English. Do not consider the redesign visually approved until compared with the supplied references.
