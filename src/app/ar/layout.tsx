import type { ReactNode } from "react";
import SiteDocument, { siteViewport } from "@/components/site-document";
import { siteMetadata } from "@/lib/seo";

export const metadata = siteMetadata("ar");
export const viewport = siteViewport;

export default function RootLayout({ children }: { children: ReactNode }) {
  return <SiteDocument lang="ar">{children}</SiteDocument>;
}
