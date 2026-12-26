import type { NextConfig } from "next";

const MONTH = 60 * 60 * 24 * 30; // seconds

// Skills, Journey and About had pages of their own; old links land on the section.
const SECTIONS = ["skills", "journey", "about"];

const nextConfig: NextConfig = {
  images: {
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: MONTH,
  },
  redirects: async () =>
    ["", "/fr", "/ar"].flatMap((lang) =>
      SECTIONS.map((id) => ({
        source: `${lang}/${id}`,
        destination: `${lang || "/"}#${id}`,
        permanent: true,
      })),
    ),
  // Pictures, clips and music from public/ stay in the browser for a month, so a
  // replaced file needs a new name. PDFs are left out: a new CV shows at once.
  headers: async () => [
    {
      source: "/:file((?!_next/|api/).*\\.(?:avif|webp|jpg|png|mp4|mp3))",
      headers: [{ key: "Cache-Control", value: `public, max-age=${MONTH}` }],
    },
  ],
  experimental: {
    // One root layout per language (and one for /admin), so there is no single
    // layout to wrap a 404 in. See src/app/global-not-found.tsx.
    globalNotFound: true,
  },
};

export default nextConfig;
