// /admin — kept out of search engines, styled with the public site's own
// identity (see admin.css): deep blues, bone text, lime accent, Georgia + Geist.

import type { Metadata } from "next";
import { Geist } from "next/font/google";
import "./admin.css";
import "./admin-tools.css";

const sans = Geist({ subsets: ["latin"], variable: "--adm-sans" });

export const metadata: Metadata = {
  title: "Admin — Ouss",
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <div className={`adm ${sans.variable}`}>{children}</div>;
}
