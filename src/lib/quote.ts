// A quote (devis): its shape, its wording in French and English, and its sums.
// Shared by the editor, the PDF and the tests. No database and no network here.

export type QuoteLang = "fr" | "en";
export type QuoteStatus = "draft" | "sent" | "accepted" | "declined";
export type Unit = "hour" | "day" | "item";

export const QUOTE_STATUSES: Record<QuoteStatus, string> = {
  draft: "Draft",
  sent: "Sent",
  accepted: "Accepted",
  declined: "Declined",
};
export const CURRENCIES = ["DZD", "EUR", "USD"] as const;
export type Currency = (typeof CURRENCIES)[number];

export interface LineText {
  title: string;
  detail: string;
}
export interface QuoteLine {
  id: string;
  qty: number;
  unit: Unit;
  price: number;
  fr: LineText;
  en: LineText;
}
export interface QuoteText {
  title: string;
  intro: string;
  terms: string;
}
export type QuoteTexts = Record<QuoteLang, QuoteText>;

export interface Quote {
  id: string;
  number: string;
  project_id: string | null;
  status: QuoteStatus;
  lang: QuoteLang;
  client_name: string;
  client_details: string | null;
  currency: Currency;
  tax_rate: number;
  deposit_percent: number;
  issued_on: string;
  valid_until: string | null;
  texts: QuoteTexts;
  lines: QuoteLine[];
}

/** What every new quote starts from, and the sender printed on it. */
export interface QuoteProfile {
  name: string;
  details: string;
  legal: string;
  payment: string;
  currency: Currency;
  rate: number;
  tax_rate: number;
  deposit_percent: number;
  valid_days: number;
  terms: Record<QuoteLang, string>;
}

export const emptyText = (): QuoteText => ({ title: "", intro: "", terms: "" });
export const emptyLine = (): LineText => ({ title: "", detail: "" });

export const LABELS = {
  fr: {
    quote: "Devis",
    from: "De",
    to: "Pour",
    issued: "Émis le",
    valid: "Valable jusqu’au",
    description: "Désignation",
    qty: "Quantité",
    price: "Prix unitaire",
    amount: "Montant",
    subtotal: "Total HT",
    tax: (rate: string) => `TVA (${rate} %)`,
    total: "Total",
    totalTaxed: "Total TTC",
    deposit: (percent: number) => `Acompte à la commande (${percent} %)`,
    terms: "Conditions",
    payment: "Règlement",
    accept: "Bon pour accord",
    acceptHint: "Date, nom et signature du client",
    page: (n: number, of: number) => `Page ${n} sur ${of}`,
    units: { hour: ["heure", "heures"], day: ["jour", "jours"], item: ["forfait", "forfaits"] },
  },
  en: {
    quote: "Quote",
    from: "From",
    to: "For",
    issued: "Issued on",
    valid: "Valid until",
    description: "Description",
    qty: "Quantity",
    price: "Unit price",
    amount: "Amount",
    subtotal: "Subtotal",
    tax: (rate: string) => `Tax (${rate}%)`,
    total: "Total",
    totalTaxed: "Total including tax",
    deposit: (percent: number) => `Deposit to start (${percent}%)`,
    terms: "Terms",
    payment: "Payment",
    accept: "Accepted by the client",
    acceptHint: "Date, name and signature",
    page: (n: number, of: number) => `Page ${n} of ${of}`,
    units: { hour: ["hour", "hours"], day: ["day", "days"], item: ["item", "items"] },
  },
} satisfies Record<QuoteLang, unknown>;

const LOCALE: Record<QuoteLang, string> = { fr: "fr-FR", en: "en-GB" };

export const formatNumber = (n: number, lang: QuoteLang): string =>
  new Intl.NumberFormat(LOCALE[lang], { maximumFractionDigits: 2 }).format(n);

export const formatMoney = (n: number, currency: string, lang: QuoteLang): string =>
  new Intl.NumberFormat(LOCALE[lang], {
    style: "currency",
    currency,
    // Whole dinars, euros or dollars read better without ",00".
    minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(n);

export const formatDay = (day: string, lang: QuoteLang): string =>
  new Intl.DateTimeFormat(LOCALE[lang], { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${day}T00:00:00Z`),
  );

export function formatQty(line: Pick<QuoteLine, "qty" | "unit">, lang: QuoteLang): string {
  const [one, many] = LABELS[lang].units[line.unit];
  // French keeps the singular below two: "1,5 jour".
  const plural = lang === "fr" ? line.qty >= 2 : line.qty !== 1;
  return `${formatNumber(line.qty, lang)} ${plural ? many : one}`;
}

// Sums are made in whole cents, so the printed lines always add up to the total.
const cents = (n: number) => Math.round((n + Number.EPSILON) * 100);

export const lineTotal = (line: Pick<QuoteLine, "qty" | "price">): number => cents(line.qty * line.price) / 100;

export function totals(quote: Pick<Quote, "lines" | "tax_rate" | "deposit_percent">) {
  const net = quote.lines.reduce((sum, line) => sum + cents(lineTotal(line)), 0);
  const tax = Math.round((net * quote.tax_rate) / 100);
  const gross = net + tax;
  return {
    net: net / 100,
    tax: tax / 100,
    gross: gross / 100,
    deposit: Math.round((gross * quote.deposit_percent) / 100) / 100,
  };
}

const other = (lang: QuoteLang): QuoteLang => (lang === "fr" ? "en" : "fr");

/** A text in the language asked for, or in the other one while it isn't written yet. */
export const pick = <T extends object>(texts: Record<QuoteLang, T>, lang: QuoteLang, key: keyof T): string =>
  String(texts[lang][key] || texts[other(lang)][key] || "");

/** How many texts exist in the other language only. */
export function untranslated(quote: Pick<Quote, "texts" | "lines">, lang: QuoteLang): number {
  const from = other(lang);
  const missing = <T extends object>(texts: Record<QuoteLang, T>) =>
    (Object.keys(texts[from]) as (keyof T)[]).filter(
      (key) => String(texts[from][key]).trim() && !String(texts[lang][key]).trim(),
    ).length;
  return missing(quote.texts) + quote.lines.reduce((n, line) => n + missing({ fr: line.fr, en: line.en }), 0);
}

// ── what the PDF can print ───────────────────────────────────────────────────

// The PDF standard fonts show: WinAnsi, that is Latin-1 and these.
const EXTRA = "€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ";
const printable = (c: string) => c === "\n" || (c >= " " && c <= "~") || (c >= "\u00a0" && c <= "\u00ff") || EXTRA.includes(c);

const tidy = (s: string) =>
  s
    .normalize("NFC")
    .replace(/\r\n?/g, "\n")
    .replace(/[\u202f\u2007\u2009]/g, "\u00a0") // the thin spaces in French numbers
    .replace(/\t/g, "  ")
    .replace(/[\u2010\u2011\u2212]/g, "-")
    .replace(/[\u200b-\u200f\ufeff]/g, "");

/** The characters in `s` that the PDF can't show. */
export const unprintable = (s: string): string => [...new Set([...tidy(s)].filter((c) => !printable(c)))].join("");

/** The text as the PDF prints it. */
export const clean = (s: string) => [...tidy(s)].filter(printable).join("");

// ── reading what the browser sends ───────────────────────────────────────────

const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
const obj = (v: unknown) => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});
export const amount = (v: unknown, max: number): number => {
  const n = typeof v === "number" ? v : NaN;
  return Number.isFinite(n) ? Math.min(max, Math.max(0, Math.round(n * 100) / 100)) : 0;
};

const lineText = (v: unknown): LineText => ({ title: str(obj(v).title, 200), detail: str(obj(v).detail, 1000) });

export function cleanLines(v: unknown): QuoteLine[] {
  if (!Array.isArray(v)) return [];
  return v.slice(0, 60).map((raw, i) => {
    const line = obj(raw);
    return {
      id: str(line.id, 40) || `line-${i}`,
      qty: amount(line.qty, 100_000),
      unit: line.unit === "day" || line.unit === "item" ? line.unit : "hour",
      price: amount(line.price, 1_000_000_000),
      fr: lineText(line.fr),
      en: lineText(line.en),
    };
  });
}

export function cleanTexts(v: unknown): QuoteTexts {
  const one = (raw: unknown): QuoteText => ({
    title: str(obj(raw).title, 200),
    intro: str(obj(raw).intro, 3000),
    terms: str(obj(raw).terms, 3000),
  });
  return { fr: one(obj(v).fr), en: one(obj(v).en) };
}

export const isCurrency = (v: unknown): v is Currency => CURRENCIES.includes(v as Currency);
export const isQuoteLang = (v: unknown): v is QuoteLang => v === "fr" || v === "en";

export function cleanProfile(v: unknown, fallback: { name: string; email: string }): QuoteProfile {
  const p = obj(v);
  const terms = obj(p.terms);
  const saved = Object.keys(p).length > 0;
  return {
    name: str(p.name, 120) || fallback.name,
    details: saved ? str(p.details, 600) : fallback.email,
    legal: str(p.legal, 600),
    payment: str(p.payment, 600),
    currency: isCurrency(p.currency) ? p.currency : "EUR",
    rate: amount(p.rate, 1_000_000),
    tax_rate: amount(p.tax_rate, 100),
    deposit_percent: Math.round(saved ? amount(p.deposit_percent, 100) : 30),
    valid_days: Math.round(saved ? amount(p.valid_days, 365) : 30),
    terms: { fr: str(terms.fr, 3000), en: str(terms.en, 3000) },
  };
}

// ── from tasks ───────────────────────────────────────────────────────────────

/** One line per task: its estimate in hours at the hourly rate. No estimate means 0, to be filled in. */
export function linesFromTasks(
  tasks: { id: string; title: string; estimate_minutes: number | null }[],
  lang: QuoteLang,
  rate: number,
): QuoteLine[] {
  return tasks.slice(0, 60).map((task) => ({
    id: task.id,
    qty: Math.round(((task.estimate_minutes ?? 0) / 60) * 100) / 100,
    unit: "hour",
    price: rate,
    fr: emptyLine(),
    en: emptyLine(),
    [lang]: { title: task.title.slice(0, 200), detail: "" },
  }));
}
