// Languages and the URLs they live at: "/" is English, "/fr" and "/ar" mirror it.

export const LANGS = ["en", "fr", "ar"] as const;
export type Lang = (typeof LANGS)[number];

export const SITE = "https://oussamabenberkane.com";

export const dirOf = (lang: Lang) => (lang === "ar" ? "rtl" : "ltr");

/** The address of an English path in another language: ("fr", "/privacy") → "/fr/privacy". */
export function pathFor(lang: Lang, path = "/"): string {
  if (lang === "en") return path;
  return path === "/" ? `/${lang}` : `/${lang}${path}`;
}

/** hreflang map for a page that exists in every language. */
export const alternates = (path = "/") => ({
  en: path,
  fr: pathFor("fr", path),
  ar: pathFor("ar", path),
  "x-default": path,
});

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const PRESENT: Record<Lang, string> = { en: "Present", fr: "Aujourd’hui", ar: "حتى الآن" };

/** Months since year 0 for "Nov 2026", or today for "Present". Null when it can't be read. */
export function monthIndex(value: string): number | null {
  if (/^present$/i.test(value)) {
    const now = new Date();
    return now.getUTCFullYear() * 12 + now.getUTCMonth() + now.getUTCDate() / 31;
  }
  const [, name, year] = value.match(/^([A-Za-z]{3})[a-z]*\.? (\d{4})$/) ?? [];
  const month = MONTHS.indexOf(name?.toLowerCase() ?? "");
  return month < 0 ? null : Number(year) * 12 + month;
}

/** "Nov 2026" or "Present", in the page's language. Anything else is returned as written. */
export function formatMonth(value: string, lang: Lang): string {
  if (lang === "en") return value;
  if (/^present$/i.test(value)) return PRESENT[lang];
  const [, name, year] = value.match(/^([A-Za-z]{3})[a-z]*\.? (\d{4})$/) ?? [];
  const month = MONTHS.indexOf(name?.toLowerCase() ?? "");
  if (month < 0) return value;
  return new Intl.DateTimeFormat(lang === "ar" ? "ar-u-nu-latn" : "fr", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(Number(year), month)));
}
