import { pathFor, type Lang } from "@/lib/i18n";
import { translations } from "@/lib/translations";

/** Copyright, the privacy notice, and a way back up. */
export default function SiteFooter({
  lang,
  href,
  label,
  className = "p2-footer",
}: {
  lang: Lang;
  href: string;
  label: string;
  className?: string;
}) {
  return (
    <footer className={className}>
      <span>© 2026 Oussama Benberkane</span>
      <a href={pathFor(lang, "/privacy")}>{translations[lang].privacy}</a>
      <a href={href}>{label}</a>
    </footer>
  );
}
