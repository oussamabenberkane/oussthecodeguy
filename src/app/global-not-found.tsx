// Shown for any address that matches no page. It renders its own <html>
// because the site has one root layout per language.

import type { Metadata } from "next";
import MissingPage from "@/components/missing-page";
import SiteDocument from "@/components/site-document";

export const metadata: Metadata = { title: "Page not found | Oussama Benberkane" };

export default function GlobalNotFound() {
  return (
    <SiteDocument lang="en">
      <MissingPage />
    </SiteDocument>
  );
}
