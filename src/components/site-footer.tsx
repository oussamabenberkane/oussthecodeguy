// The end of every public page: who this is, the way to the rest of the site,
// and Béjaïa at night behind it all.

import Link from "next/link";
import BayOfBejaia from "@/components/bay-of-bejaia";
import BayStage from "@/components/bay-stage";
import BejaiaTime from "@/components/bejaia-time";
import { pathFor, type Lang } from "@/lib/i18n";
import { siteContent } from "@/lib/site-content";
import { translations } from "@/lib/translations";

const SECTIONS = ["work", "skills", "journey", "about", "contact"]; // in the order of `nav`

/** `home`: the sections are on this same page. */
export default async function SiteFooter({ lang, home = false }: { lang: Lang; home?: boolean }) {
  const t = translations[lang];
  const { profile } = await siteContent();
  return (
    <footer className="site-foot">
      <div className="foot-in">
        <div>
          <p className="foot-name">
            {t.firstName} {t.lastName}
          </p>
          <p>{t.eyebrow}</p>
          <BejaiaTime text={t.footer.time} />
        </div>
        <div className="foot-links">
          <nav aria-label={t.footer.nav}>
            {SECTIONS.map((id, i) =>
              home ? (
                <a key={id} href={`#${id}`}>
                  {t.nav[i]}
                </a>
              ) : (
                <Link key={id} href={`${pathFor(lang)}#${id}`}>
                  {t.nav[i]}
                </Link>
              ),
            )}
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
      <div className="foot-view">
        <BayOfBejaia />
      </div>
      <BayStage />
      <div className="foot-base">
        <span>
          © 2026 <bdi>Oussama Benberkane</bdi>
        </span>
        <Link href={pathFor(lang, "/privacy")}>{t.privacy}</Link>
        <a href="#top">{t.footer.top}</a>
      </div>
    </footer>
  );
}
