// The end of every public page: who this is, the way to the rest of the site,
// and Béjaïa at night behind it all.

import type { ReactNode } from "react";
import Link from "next/link";
import BayOfBejaia from "@/components/bay-of-bejaia";
import BayStage from "@/components/bay-stage";
import BejaiaTime from "@/components/bejaia-time";
import { pathFor, type Lang } from "@/lib/i18n";
import { siteContent } from "@/lib/site-content";
import { translations } from "@/lib/translations";

const SECTIONS = ["work", "skills", "journey", "about", "contact"]; // in the order of `nav`

/**
 * `children` is the contact section, on the home page and the section pages. It takes the place of the name
 * and the links, which the navbar and the section itself already give there.
 */
export default async function SiteFooter({ lang, children }: { lang: Lang; children?: ReactNode }) {
  const t = translations[lang];
  const { profile } = await siteContent();
  return (
    <footer className="site-foot" id={children ? "contact" : undefined}>
      {children ?? (
        <div className="foot-in">
          <div>
            <p className="foot-name">
              {t.firstName} {t.lastName}
            </p>
            <p>{t.eyebrow}</p>
          </div>
          <div className="foot-links">
            <nav aria-label={t.footer.nav}>
              {SECTIONS.map((id, i) => (
                <Link
                  key={id}
                  href={id === "work" || id === "contact" ? `${pathFor(lang)}#${id}` : pathFor(lang, `/${id}`)}
                >
                  {t.nav[i]}
                </Link>
              ))}
            </nav>
            <div className="foot-social">
              {profile.social.map((s) => (
                <a key={s.label} href={s.href} target="_blank" rel="noopener noreferrer">
                  <bdi>{s.label}</bdi>
                </a>
              ))}
            </div>
          </div>
        </div>
      )}
      <div className="foot-view">
        <BayOfBejaia />
      </div>
      <BayStage />
      <div className="foot-base">
        <span>
          © 2026 <bdi>Oussama Benberkane</bdi>
        </span>
        <BejaiaTime text={t.footer.time} />
        <Link href={pathFor(lang, "/privacy")}>{t.privacy}</Link>
        <a href="#top">{t.footer.top}</a>
      </div>
    </footer>
  );
}
