"use client";

import { LANGS, pathFor, type Lang } from "@/lib/i18n";

/** Switches language on the same page. Each language is its own document, so this is a full load. */
export default function LanguageSelect({
  lang,
  label,
  path = "/",
}: {
  lang: Lang;
  label: string;
  path?: string;
}) {
  return (
    <select
      aria-label={label}
      value={lang}
      onChange={(e) =>
        window.location.assign(pathFor(e.target.value as Lang, path) + window.location.hash)
      }
    >
      {LANGS.map((l) => (
        <option key={l} value={l}>
          {l.toUpperCase()}
        </option>
      ))}
    </select>
  );
}
