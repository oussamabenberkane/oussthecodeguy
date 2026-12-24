// How the site's emails look. Two kinds share one signature:
//   personalEmail  what the owner writes in the admin: plain and light, like a personal email
//   alertEmail     what the site sends the owner by itself: dark, like the site
// Mail apps run old HTML, so: tables, inline styles, no web fonts, and pictures
// by full address. Each email also has a plain-text version. No network here.

import { dirOf, SITE, type Lang } from "./i18n";
import { profile } from "./portfolio";

export interface Email {
  text: string;
  html: string;
}

const SIGNATURE: Record<Lang, { name: string; title: string }> = {
  en: { name: profile.name, title: "Full Stack Engineer · AI & Automation" },
  fr: { name: profile.name, title: "Ingénieur Full-Stack · IA et automatisation" },
  ar: { name: "أسامة بن بركان", title: "مهندس تطوير متكامل · الذكاء الاصطناعي والأتمتة" },
};
const NAMES = Object.values(SIGNATURE).map((s) => s.name);
const WEBSITE = { label: SITE.replace("https://", ""), href: SITE };
const LINKS = [
  ...["LinkedIn", "GitHub"].flatMap((label) => profile.social.filter((s) => s.label === label)),
  { label: "GitLab", href: "https://gitlab.com/oussamabenberkane.pro" },
];

const SANS = "Arial,Helvetica,sans-serif";
const heading = (lang: Lang) => (lang === "ar" ? "Tahoma,Arial,sans-serif" : "Georgia,'Times New Roman',serif");

const escape = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

const count = (s: string, what: RegExp) => s.match(what)?.length ?? 0;
const FRENCH = /\b(je|vous|nous|le|la|les|des|une|du|et|est|pour|avec|dans|sur|que|qui|pas|votre|vos|mon|merci|bonjour|bonsoir|cordialement)\b/gi;
const ENGLISH = /\b(i|you|we|the|an|and|is|are|for|with|in|to|of|that|this|it|not|your|my|thanks|thank|hi|hello|regards)\b/gi;

/** The language a text is written in, or `otherwise` when its words don't say. */
export function languageOf(s: string, otherwise: Lang = "en"): Lang {
  const arabic = count(s, /\p{Script=Arabic}/gu);
  if (arabic && arabic >= count(s, /\p{Script=Latin}/gu)) return "ar";
  const lead = count(s, FRENCH) - count(s, ENGLISH);
  return lead > 0 ? "fr" : lead < 0 ? "en" : otherwise;
}

/** Which way a paragraph reads, from its first letter. Outlook doesn't know dir="auto". */
function direction(paragraph: string): string {
  const [letter] = /\p{L}/u.exec(paragraph) ?? [];
  if (!letter) return "";
  return /[\p{Script=Arabic}\p{Script=Hebrew}]/u.test(letter) ? "rtl" : "ltr";
}

/** Typed text as paragraphs, each in its own direction (Arabic inside English, and the reverse). */
const paragraphs = (s: string) =>
  s
    .trim()
    .split(/\n{2,}/)
    .map((p) => {
      const dir = direction(p);
      const side = dir && ` dir="${dir}" align="${dir === "rtl" ? "right" : "left"}"`;
      return `<p${side} style="margin:0 0 1em">${escape(p).replace(/\n/g, "<br>")}</p>`;
    })
    .join("\n");

export function signatureHtml(lang: Lang, dark = false): string {
  const { name, title } = SIGNATURE[lang];
  // On a phone the title may break at its dot, never inside "AI & Automation".
  const parts = title.split(" · ").map((part) => escape(part).replace(/ /g, "&nbsp;"));
  const link = ({ label, href }: { label: string; href: string }) =>
    `<a class="sig-link" href="${href}" style="color:${dark ? "#c3ef72" : "#14537a"};text-decoration:none;white-space:nowrap">${label}</a>`;
  const side = lang === "ar" ? "left" : "right";
  return `<table role="presentation" dir="${dirOf(lang)}" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse">
<tr>
<td valign="middle" style="padding-${side}:16px"><img src="${SITE}/email/portrait.png" width="64" height="64" alt="${name}" style="display:block;border:0;width:64px;height:64px"></td>
<td valign="middle" class="sig-soft" style="font:13px/20px ${SANS};color:${dark ? "#b6c6d1" : "#5a6b78"}">
<span class="sig-name" style="font:17px/24px ${heading(lang)};color:${dark ? "#f8f6ee" : "#09253a"}">${name}</span><br>
${parts.join(" &middot; ")}<br>
${link(WEBSITE)}<br>
${LINKS.map(link).join(" &middot; ")}
</td>
</tr>
</table>`;
}

export function signatureText(lang: Lang): string {
  const { name, title } = SIGNATURE[lang];
  return [name, title, SITE, ...LINKS.map((l) => `${l.label}: ${l.href}`)].join("\n");
}

const page = (lang: Lang, scheme: string, css: string, body: string) => `<!doctype html>
<html lang="${lang}" dir="${dirOf(lang)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="${scheme}">
<meta name="supported-color-schemes" content="${scheme}">
<style>${css}</style>
</head>
${body}
</html>`;

const WROTE: Record<Lang, (date: string) => string> = {
  en: (date) => `On ${date}, you wrote on my site:`,
  fr: (date) => `Le ${date}, vous avez écrit sur mon site :`,
  ar: (date) => `كتبت على موقعي في ${date}:`,
};

/**
 * An email the owner wrote. `lang` is the language it is written in. `quote` is
 * the message it answers, which came from a form, so its writer has no copy.
 * Without the signature it ends with the name alone. A name the owner already
 * typed at the end isn't repeated.
 */
export function personalEmail(mail: {
  body: string;
  lang: Lang;
  signed: boolean;
  quote?: { message: string; sentAt: Date; lang: Lang } | null;
}): Email {
  const { lang, signed, quote } = mail;
  const { name } = SIGNATURE[lang];
  let body = mail.body.trim();
  const last = body.split("\n").at(-1)!.replace(/[\s.,،]+$/, "");
  if (NAMES.includes(last)) body = body.slice(0, body.lastIndexOf("\n") + 1).trim() || body;
  const text = [body];
  const html = [paragraphs(body)];
  if (signed) {
    text.push(`-- \n${signatureText(lang)}`);
    html.push(`<div style="margin:24px 0 0">${signatureHtml(lang)}</div>`);
  } else if (!NAMES.some((n) => n.split(" ")[0] === last)) {
    text.push(name);
    html.push(paragraphs(name));
  }
  if (quote) {
    const intro = WROTE[quote.lang](
      new Intl.DateTimeFormat(quote.lang === "en" ? "en-GB" : quote.lang, {
        dateStyle: "long",
        timeZone: process.env.ADMIN_TZ || "Africa/Algiers",
      }).format(quote.sentAt),
    );
    const start = quote.lang === "ar" ? "right" : "left";
    text.push(`${intro}\n${quote.message.replace(/^/gm, "> ")}`);
    html.push(`<div class="quote" dir="${dirOf(quote.lang)}" style="margin:32px 0 0;color:#5a6b78">
<p style="margin:0 0 8px">${intro}</p>
<blockquote style="margin:0;padding:0 14px;border-${start}:2px solid #c5ced5">${paragraphs(quote.message)}</blockquote>
</div>`);
  }
  // No background or text colour of its own, so a dark mail app can use its own.
  const css =
    "@media (prefers-color-scheme:dark){.sig-name{color:#f8f6ee!important}.sig-soft,.quote{color:#aebdc8!important}.sig-link{color:#8fc7ea!important}}";
  return {
    text: text.join("\n\n"),
    html: page(
      lang,
      "light dark",
      css,
      `<body style="margin:0;padding:0"><div dir="${dirOf(lang)}" style="font:15px/1.55 ${SANS}">
${html.join("\n")}
</div></body>`,
    ),
  };
}

/** An email the site sends the owner. In English, like the admin. */
export function alertEmail(mail: { title: string; body?: string | null; quoted?: boolean; replyTo?: string | null }): Email {
  const { title, quoted, replyTo } = mail;
  const body = mail.body?.trim();
  const answer = replyTo && `Reply to this email to answer ${replyTo}.`;
  const row = (content: string, style: string) => `<tr><td style="${style}">${content}</td></tr>`;
  const box = quoted
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="#10344c" style="padding:18px 20px 3px;background:#10344c;border-radius:8px;font:15px/1.6 ${SANS};color:#f8f6ee">${paragraphs(body ?? "")}</td></tr></table>`
    : paragraphs(body ?? "");
  const rows = [
    row(
      `Ouss<span style="color:#bdf345">.</span>`,
      "padding:26px 28px 0;font:bold 26px/30px Georgia,'Times New Roman',serif;color:#f8f6ee;letter-spacing:-1px",
    ),
    row(
      escape(title),
      "padding:26px 28px 0;font:24px/31px Georgia,'Times New Roman',serif;color:#f8f6ee;word-break:break-word",
    ),
    body && row(box, `padding:16px 28px 0;font:15px/1.6 ${SANS};color:#d5dfe6;word-break:break-word`),
    answer && row(escape(answer), `padding:14px 28px 0;font:13px/20px ${SANS};color:#b6c6d1;word-break:break-word`),
    row(
      `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="#bdf345" style="background:#bdf345;border-radius:6px"><a href="${SITE}/admin" style="display:inline-block;padding:11px 18px;font:bold 14px/20px ${SANS};color:#09253a;text-decoration:none">Open the admin</a></td></tr></table>`,
      "padding:22px 28px 28px",
    ),
    row(signatureHtml("en", true), "padding:22px 28px 26px;border-top:1px solid #29465a"),
  ];
  return {
    text: [title, body, answer, `Open the admin: ${SITE}/admin`, `-- \n${signatureText("en")}`].filter(Boolean).join("\n\n"),
    html: page(
      "en",
      "dark",
      "",
      `<body bgcolor="#061c2d" style="margin:0;padding:0;background:#061c2d">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#061c2d" style="background:#061c2d"><tr><td align="center" style="padding:24px 12px">
<!--[if mso]><table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#0b293e" style="max-width:560px;background:#0b293e;border-radius:12px;text-align:left">
${rows.filter(Boolean).join("\n")}
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table>
</body>`,
    ),
  };
}
