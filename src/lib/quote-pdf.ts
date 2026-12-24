import "server-only";

// Lays a quote out as an A4 PDF, in French or English. Text is set in the PDF
// standard fonts, which cover both languages but not Arabic: characters they
// don't have are left out, and the editor warns about them.

import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFPage } from "pdf-lib";
import {
  clean,
  formatDay,
  formatMoney,
  formatNumber,
  formatQty,
  LABELS,
  lineTotal,
  pick,
  totals,
  type Quote,
  type QuoteLang,
  type QuoteProfile,
} from "./quote";

const A4: [number, number] = [595.28, 841.89];
const LEFT = 48;
const RIGHT = A4[0] - 48;
const WIDTH = RIGHT - LEFT;
const FOOT = 64;

const INK = rgb(0.036, 0.145, 0.227); // the site's deep blue
const SOFT = rgb(0.33, 0.42, 0.49);
const RULE = rgb(0.82, 0.86, 0.89);
const LIME = rgb(0.741, 0.953, 0.271);

/** Breaks text into lines that fit, keeping its own line breaks. */
export function wrap(text: string, font: Pick<PDFFont, "widthOfTextAtSize">, size: number, width: number): string[] {
  const fits = (s: string) => font.widthOfTextAtSize(s, size) <= width;
  const out: string[] = [];
  for (const paragraph of clean(text).trimEnd().split("\n")) {
    let line = "";
    for (let word of paragraph.split(" ")) {
      const next = line ? `${line} ${word}` : word;
      if (fits(next)) {
        line = next;
        continue;
      }
      if (line) out.push(line);
      // A word wider than the column, such as a long address, is cut.
      while (!fits(word)) {
        let n = word.length - 1;
        while (n > 1 && !fits(word.slice(0, n))) n--;
        out.push(word.slice(0, n));
        word = word.slice(n);
        if (word.length <= 1) break;
      }
      line = word;
    }
    out.push(line);
  }
  return out;
}

export async function quotePdf(quote: Quote, profile: QuoteProfile, lang: QuoteLang): Promise<Uint8Array> {
  const t = LABELS[lang];
  const doc = await PDFDocument.create();
  const [sans, bold, serif] = await Promise.all([
    doc.embedFont(StandardFonts.Helvetica),
    doc.embedFont(StandardFonts.HelveticaBold),
    doc.embedFont(StandardFonts.TimesRoman),
  ]);
  const title = pick(quote.texts, lang, "title");
  doc.setTitle(clean(`${t.quote} ${quote.number}${title ? ` - ${title}` : ""}`));
  doc.setAuthor(clean(profile.name));
  doc.setLanguage(lang === "fr" ? "fr-FR" : "en-GB");

  const pages: PDFPage[] = [];
  let page!: PDFPage;
  let y = 0;
  const newPage = () => {
    page = doc.addPage(A4);
    pages.push(page);
    y = A4[1] - 56;
  };
  newPage();

  interface Style {
    font?: PDFFont;
    size?: number;
    color?: typeof INK;
    leading?: number;
  }
  const put = (s: string, x: number, at: number, { font = sans, size = 9.5, color = INK }: Style = {}) =>
    page.drawText(clean(s), { x, y: at, font, size, color });
  const putRight = (s: string, x: number, at: number, style: Style = {}) =>
    put(s, x - (style.font ?? sans).widthOfTextAtSize(clean(s), style.size ?? 9.5), at, style);
  const rule = (at: number, color = RULE, thickness = 0.75) =>
    page.drawLine({ start: { x: LEFT, y: at }, end: { x: RIGHT, y: at }, color, thickness });
  const need = (height: number, again?: () => void) => {
    if (y - height >= FOOT) return;
    newPage();
    again?.();
  };
  /** A block of wrapped text that may continue on the next page. Moves y below it. */
  const flow = (s: string, x: number, width: number, style: Style = {}) => {
    const size = style.size ?? 9.5;
    const leading = style.leading ?? size * 1.45;
    for (const line of wrap(s, style.font ?? sans, size, width)) {
      need(leading);
      put(line, x, y - size, style);
      y -= leading;
    }
  };

  // ── heading ──
  page.drawRectangle({ x: LEFT, y: y - 2, width: 34, height: 4, color: LIME });
  put(t.quote, LEFT, y - 38, { font: serif, size: 32 });
  putRight(quote.number, RIGHT, y - 22, { font: bold, size: 12 });
  putRight(`${t.issued} ${formatDay(quote.issued_on, lang)}`, RIGHT, y - 37, { color: SOFT });
  if (quote.valid_until) {
    putRight(`${t.valid} ${formatDay(quote.valid_until, lang)}`, RIGHT, y - 50, { color: SOFT });
  }
  y -= 84;

  // ── who it is from and for ──
  const half = WIDTH / 2 - 16;
  const top = y;
  const party = (label: string, name: string, details: string, x: number) => {
    y = top;
    put(label, x, y - 9, { size: 8.5, color: SOFT });
    y -= 16;
    flow(name, x, half, { font: bold, size: 11 });
    if (details.trim()) flow(details, x, half, { color: SOFT });
    return y;
  };
  const left = party(t.from, profile.name, [profile.details, profile.legal].filter((s) => s.trim()).join("\n"), LEFT);
  const right = party(t.to, quote.client_name, quote.client_details ?? "", LEFT + WIDTH / 2 + 16);
  y = Math.min(left, right) - 22;

  // ── what it is about ──
  if (title) {
    flow(title, LEFT, WIDTH, { font: serif, size: 17, leading: 21 });
    y -= 4;
  }
  const intro = pick(quote.texts, lang, "intro");
  if (intro.trim()) flow(intro, LEFT, WIDTH - 60, { color: SOFT });
  y -= 14;

  // ── lines ──
  const money = (n: number) => formatMoney(n, quote.currency, lang);
  const columns = { qty: LEFT + WIDTH * 0.68, price: LEFT + WIDTH * 0.84, amount: RIGHT };
  const describe = WIDTH * 0.52;
  const header = () => {
    const style = { size: 8.5, color: SOFT };
    put(t.description, LEFT, y - 9, style);
    putRight(t.qty, columns.qty, y - 9, style);
    putRight(t.price, columns.price, y - 9, style);
    putRight(t.amount, columns.amount, y - 9, style);
    y -= 16;
    rule(y, INK, 1);
    y -= 10;
  };
  need(80);
  header();
  for (const line of quote.lines) {
    const words = { fr: line.fr, en: line.en };
    const name = wrap(pick(words, lang, "title"), bold, 9.5, describe);
    const detail = pick(words, lang, "detail").trim();
    const small = detail ? wrap(detail, sans, 8.5, describe) : [];
    // A line stays whole unless it is longer than a page can hold.
    need(Math.min(name.length * 13.5 + small.length * 12 + 14, 500), header);
    putRight(formatQty(line, lang), columns.qty, y - 9.5);
    putRight(money(line.price), columns.price, y - 9.5);
    putRight(money(lineTotal(line)), columns.amount, y - 9.5, { font: bold });
    for (const s of name) {
      put(s, LEFT, y - 9.5, { font: bold });
      y -= 13.5;
    }
    for (const s of small) {
      need(12, header);
      put(s, LEFT, y - 8.5, { size: 8.5, color: SOFT });
      y -= 12;
    }
    y -= 6;
    rule(y);
    y -= 9;
  }

  // ── sums ──
  const sum = totals(quote);
  const taxed = quote.tax_rate > 0;
  const rows: [string, string][] = taxed
    ? [
        [t.subtotal, money(sum.net)],
        [t.tax(formatNumber(quote.tax_rate, lang)), money(sum.tax)],
      ]
    : [];
  need(rows.length * 16 + 64);
  y -= 4;
  const labels = LEFT + WIDTH * 0.52;
  for (const [label, value] of rows) {
    put(label, labels, y - 9.5, { color: SOFT });
    putRight(value, RIGHT, y - 9.5);
    y -= 16;
  }
  put(taxed ? t.totalTaxed : t.total, labels, y - 15, { font: bold, size: 11 });
  putRight(money(sum.gross), RIGHT, y - 16, { font: serif, size: 18 });
  y -= 28;
  if (quote.deposit_percent > 0) {
    put(t.deposit(quote.deposit_percent), labels, y - 9.5, { color: SOFT });
    putRight(money(sum.deposit), RIGHT, y - 9.5);
    y -= 16;
  }
  y -= 18;

  // ── terms, payment and signature ──
  for (const [label, body] of [
    [t.terms, pick(quote.texts, lang, "terms")],
    [t.payment, profile.payment],
  ]) {
    if (!body.trim()) continue;
    need(40);
    put(label, LEFT, y - 10, { font: bold, size: 10 });
    y -= 17;
    flow(body, LEFT, WIDTH, { size: 9, color: SOFT });
    y -= 10;
  }
  need(100);
  page.drawRectangle({
    x: LEFT + WIDTH * 0.52,
    y: y - 90,
    width: WIDTH * 0.48,
    height: 90,
    borderColor: RULE,
    borderWidth: 0.75,
  });
  put(t.accept, LEFT + WIDTH * 0.52 + 12, y - 19, { font: bold, size: 10 });
  put(t.acceptHint, LEFT + WIDTH * 0.52 + 12, y - 32, { size: 8.5, color: SOFT });

  pages.forEach((p, i) => {
    page = p;
    put(`${profile.name}, ${quote.number}`, LEFT, 34, { size: 8, color: SOFT });
    putRight(t.page(i + 1, pages.length), RIGHT, 34, { size: 8, color: SOFT });
  });
  return doc.save();
}
