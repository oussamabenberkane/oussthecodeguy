// What the home page and the section pages share: the navbar and chat (the
// shell), and the contact footer. It is their layout, so moving between them
// keeps the chat open and its messages.

import type { ReactNode } from "react";
import SiteShell from "@/components/home/shell";
import { Contact } from "@/components/home/sections";
import SiteFooter from "@/components/site-footer";
import type { Lang } from "@/lib/i18n";
import { siteContent } from "@/lib/site-content";
import { translations } from "@/lib/translations";
import "@/app/portfolio2.css";

export default async function SiteFrame({ lang, children }: { lang: Lang; children: ReactNode }) {
  const t = translations[lang];
  const { profile } = await siteContent();
  return (
    <SiteShell lang={lang} ui={t.ui} nav={t.nav} home={t.home} privacy={t.privacy}>
      <main id="main" className="melt">
        {children}
      </main>
      <SiteFooter lang={lang}>
        <Contact lang={lang} t={t} profile={profile} />
      </SiteFooter>
    </SiteShell>
  );
}
