// The <html> shell shared by the English, French and Arabic root layouts. Each
// language has its own root layout so that `lang` and `dir` are right in the
// HTML the server sends, not patched in later.

import type { Viewport } from "next";
import { Geist } from "next/font/google";
import type { ReactNode } from "react";
import { SoundProvider } from "@/components/sound";
import { SITE, dirOf, type Lang } from "@/lib/i18n";
import "@/app/globals.css";

const sans = Geist({ subsets: ["latin"], variable: "--p2-sans" });

export const siteViewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: "#17110e",
  colorScheme: "dark",
};

const person = JSON.stringify({
  "@context": "https://schema.org",
  "@type": "Person",
  name: "Oussama Benberkane",
  url: SITE,
  jobTitle: "Software Engineer",
  sameAs: ["https://github.com/oussamabenberkane", "https://www.linkedin.com/in/oussama-benberkane/"],
  knowsAbout: ["Software engineering", "Cloud infrastructure", "Artificial intelligence"],
});

export default function SiteDocument({ lang, children }: { lang: Lang; children: ReactNode }) {
  return (
    <html lang={lang} dir={dirOf(lang)} data-scroll-behavior="smooth" className={`site ${sans.variable} h-full antialiased`}>
      <body className="min-h-full">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: person }} />
        <SoundProvider>{children}</SoundProvider>
      </body>
    </html>
  );
}
