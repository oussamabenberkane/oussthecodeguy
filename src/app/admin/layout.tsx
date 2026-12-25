// /admin — kept out of search engines, styled with the public site's own
// identity (see admin.css): deep blues, bone text, lime accent, Georgia + Geist.
// A root layout of its own: no ambient sound, no public metadata. The timer's music
// plays from here, so it carries on from page to page.

import type { Metadata } from "next";
import { Geist } from "next/font/google";
import { siteViewport } from "@/components/site-document";
import "../globals.css";
import "./admin.css";
import "./admin-tools.css";
import "./fields.css";
import "./projects/projects.css";
import "./projects/player.css";
import "./sidebar.css";
import "./phone.css";
import { PhoneRoom } from "./phone";
import { MusicPlayer } from "./projects/player";

const sans = Geist({ subsets: ["latin"], variable: "--adm-sans" });

export const viewport = siteViewport;
export const metadata: Metadata = {
  title: "Admin — Ouss",
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full">
        <div className={`adm ${sans.variable}`}>
          {children}
          <MusicPlayer />
          <PhoneRoom />
        </div>
      </body>
    </html>
  );
}
