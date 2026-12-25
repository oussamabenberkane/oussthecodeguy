"use client";

// Edits one devis. Everything saves by itself; the language switch at the top
// changes the wording you see and the language of the PDF.

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  CURRENCIES,
  emptyLine,
  formatMoney,
  LABELS,
  lineTotal,
  QUOTE_STATUSES,
  totals,
  unprintable,
  untranslated,
  type Quote,
  type QuoteLang,
  type QuoteLine,
  type QuoteText,
  type Unit,
} from "@/lib/quote";
import { quoteSlug } from "@/lib/slugs";
import { send } from "../../../client";
import { DateField, Select, toOptions } from "../../../fields";
import { More } from "../../../phone";
import { RemoveButton } from "../../../outreach/controls";
import { SideTabs } from "../../side-tabs";
import { NumberInput } from "../controls";

const LANGS: Record<QuoteLang, string> = { fr: "French", en: "English" };
const URL = "/api/admin/work/quotes";

export function QuoteEditor({
  initial,
  projectSlug,
}: {
  initial: Quote;
  /** The address of the project it belongs to, when it has one. */
  projectSlug: string | null;
}) {
  const router = useRouter();
  const [quote, setQuote] = useState(initial);
  const [state, setState] = useState<"saved" | "waiting" | "failed">("saved");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"translate" | "project" | "pdf" | null>(null);

  // One save at a time, always of the latest version.
  const latest = useRef(initial);
  const stored = useRef(initial);
  const saving = useRef<Promise<boolean> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const save = useCallback(async (): Promise<boolean> => {
    clearTimeout(timer.current);
    while (saving.current) await saving.current;
    if (stored.current === latest.current) return true;
    const sent = latest.current;
    saving.current = send(URL, "PUT", sent).then((res) => {
      if (res.ok) stored.current = sent;
      setError(res.ok ? null : res.error);
      setState(!res.ok ? "failed" : latest.current === sent ? "saved" : "waiting");
      return res.ok;
    });
    const ok = await saving.current;
    saving.current = null;
    return ok;
  }, []);

  const change = (next: Partial<Quote>) => {
    latest.current = { ...latest.current, ...next };
    setQuote(latest.current);
    setState("waiting");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void save(), 800);
  };

  useEffect(() => {
    if (state === "saved") return;
    const stay = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", stay);
    return () => window.removeEventListener("beforeunload", stay);
  }, [state]);
  // Leaving for another admin page saves what is still waiting.
  useEffect(() => () => void save(), [save]);

  const { lang } = quote;
  const from: QuoteLang = lang === "fr" ? "en" : "fr";
  const missing = untranslated(quote, lang);
  const words = quote.texts[lang];
  const sum = totals(quote);
  const money = (n: number) => formatMoney(n, quote.currency, lang);
  const noHours = quote.lines.filter((l) => !l.qty || !l.price).length;
  const lost = unprintable(
    [quote.client_name, quote.client_details ?? "", ...Object.values(words), ...quote.lines.flatMap((l) => [l[lang].title, l[lang].detail])].join(""),
  );

  const setText = (next: Partial<QuoteText>) =>
    change({ texts: { ...quote.texts, [lang]: { ...words, ...next } } });
  const setLine = (id: string, next: Partial<QuoteLine>) =>
    change({ lines: quote.lines.map((l) => (l.id === id ? { ...l, ...next } : l)) });
  const move = (i: number, by: number) => {
    const lines = [...quote.lines];
    [lines[i], lines[i + by]] = [lines[i + by], lines[i]];
    change({ lines });
  };

  const translate = async () => {
    setBusy("translate");
    setError(null);
    const { texts, lines } = latest.current;
    const res = await send("/api/admin/work/ai", "POST", { action: "translate", to: lang, texts, lines });
    setBusy(null);
    if (!res.ok) return setError(res.error);
    // Only the wording comes from the answer, so an edit made meanwhile isn't lost.
    const answer = res.data as Pick<Quote, "texts" | "lines">;
    const byId = new Map(answer.lines.map((l) => [l.id, l[lang]]));
    change({
      texts: { ...latest.current.texts, [lang]: answer.texts[lang] },
      lines: latest.current.lines.map((l) => ({ ...l, [lang]: byId.get(l.id) ?? l[lang] })),
    });
  };

  const pdf = async (download: boolean) => {
    // The tab has to open with the click itself, or the browser blocks it.
    const tab = download ? null : window.open("", "_blank");
    setBusy("pdf");
    const ok = await save();
    setBusy(null);
    if (!ok) return tab?.close();
    const url = `${URL}/${quoteSlug(quote.number)}/pdf?lang=${lang}${download ? "&download=1" : ""}`;
    if (tab) tab.location.href = url;
    else window.location.assign(url);
  };

  return (
    <div className="wk-quote">
      <div className="wk-quote-bar">
        <fieldset className="wk-modes">
          <legend className="adm-sr">Language of the devis</legend>
          {(["fr", "en"] as const).map((l) => (
            <label key={l}>
              <input type="radio" name="lang" checked={lang === l} onChange={() => change({ lang: l })} />
              <span>{LANGS[l]}</span>
            </label>
          ))}
        </fieldset>
        <label>
          <span className="adm-sr">Status</span>
          <Select
            value={quote.status}
            onChange={(v) => change({ status: v as Quote["status"] })}
            options={toOptions(QUOTE_STATUSES)}
          />
        </label>
        <span className="wk-quote-state" role="status" data-bad={state === "failed" || undefined}>
          {{ saved: "Saved", waiting: "Saving…", failed: "Not saved" }[state]}
        </span>
        <button type="button" className="adm-btn" disabled={!!busy} onClick={() => void pdf(false)}>
          Preview
        </button>
        <button type="button" className="adm-btn" data-primary="" disabled={!!busy} onClick={() => void pdf(true)}>
          {busy === "pdf" ? "Preparing…" : `Download ${LANGS[lang]} PDF`}
        </button>
      </div>
      {error && (
        <p className="adm-error" role="alert">
          {error}
        </p>
      )}

      {missing > 0 && (
        <p className="wk-notice">
          <span>
            {missing} {missing === 1 ? "text isn’t" : "texts aren’t"} in {LANGS[lang]} yet. The PDF would show the{" "}
            {LANGS[from]} instead.
          </span>
          <button type="button" className="adm-btn" disabled={!!busy} onClick={() => void translate()}>
            {busy === "translate" ? "Translating…" : `Translate to ${LANGS[lang]}`}
          </button>
        </p>
      )}
      {noHours > 0 && (
        <p className="wk-notice">
          <span>
            {noHours} {noHours === 1 ? "line has" : "lines have"} no quantity or price yet, so {noHours === 1 ? "it counts" : "they count"} as zero.
          </span>
        </p>
      )}
      {lost && (
        <p className="wk-notice">
          <span>The PDF can’t print these characters and leaves them out: {lost.slice(0, 40)}. Write them in Latin letters.</span>
        </p>
      )}

      <div className="wk-board" data-two="">
        <section className="adm-panel wk-pane wk-main" aria-label="Lines">
          <header>
            <h3>Lines</h3>
            <span>{`${quote.lines.length} in all`}</span>
          </header>
          <div className="wk-scroll">
            <ol className="wk-lines">
              {quote.lines.map((l, i) => (
                <li key={l.id}>
                  <div className="wk-line-text" lang={lang}>
                    <input
                      className="adm-input"
                      aria-label={`Title of line ${i + 1}`}
                      maxLength={200}
                      value={l[lang].title}
                      placeholder={l[from].title || "What the client gets"}
                      onChange={(e) => setLine(l.id, { [lang]: { ...l[lang], title: e.target.value } })}
                    />
                    <textarea
                      className="adm-input"
                      aria-label={`Details of line ${i + 1}`}
                      rows={2}
                      maxLength={1000}
                      value={l[lang].detail}
                      placeholder={l[from].detail || "What is included"}
                      onChange={(e) => setLine(l.id, { [lang]: { ...l[lang], detail: e.target.value } })}
                    />
                  </div>
                  <label>
                    <span>Quantity</span>
                    <NumberInput value={l.qty} onChange={(qty) => setLine(l.id, { qty })} />
                  </label>
                  <label>
                    <span>Unit</span>
                    <Select
                      value={l.unit}
                      onChange={(v) => setLine(l.id, { unit: v as Unit })}
                      options={(["hour", "day", "item"] as const).map((u) => ({ value: u, label: LABELS[lang].units[u][0] }))}
                    />
                  </label>
                  <label>
                    <span>Unit price</span>
                    <NumberInput value={l.price} onChange={(price) => setLine(l.id, { price })} />
                  </label>
                  <strong className="num">{money(lineTotal(l))}</strong>
                  <span className="wk-row-actions">
                    <More label={`More for line ${i + 1}`}>
                      <button type="button" className="adm-btn" data-quiet="" disabled={i === 0} onClick={() => move(i, -1)}>
                        Up
                      </button>
                      <button
                        type="button"
                        className="adm-btn"
                        data-quiet=""
                        disabled={i === quote.lines.length - 1}
                        onClick={() => move(i, 1)}
                      >
                        Down
                      </button>
                      <button
                        type="button"
                        className="adm-btn"
                        data-quiet=""
                        onClick={() => change({ lines: quote.lines.filter((o) => o.id !== l.id) })}
                      >
                        Remove
                      </button>
                    </More>
                  </span>
                </li>
              ))}
            </ol>
            <button
              type="button"
              className="adm-btn"
              disabled={quote.lines.length >= 60}
              onClick={() =>
                change({
                  lines: [
                    ...quote.lines,
                    {
                      id: crypto.randomUUID(),
                      qty: 1,
                      unit: quote.lines.at(-1)?.unit ?? "hour",
                      price: quote.lines.at(-1)?.price ?? 0,
                      fr: emptyLine(),
                      en: emptyLine(),
                    },
                  ],
                })
              }
            >
              Add a line
            </button>
            <dl className="wk-totals num">
              {quote.tax_rate > 0 && (
                <>
                  <div>
                    <dt>Before tax</dt>
                    <dd>{money(sum.net)}</dd>
                  </div>
                  <div>
                    <dt>Tax</dt>
                    <dd>{money(sum.tax)}</dd>
                  </div>
                </>
              )}
              <div data-total="">
                <dt>Total</dt>
                <dd>{money(sum.gross)}</dd>
              </div>
              {quote.deposit_percent > 0 && (
                <div>
                  <dt>Deposit</dt>
                  <dd>{money(sum.deposit)}</dd>
                </div>
              )}
            </dl>
          </div>
        </section>
        <SideTabs
          label="Client, wording and terms"
          main="Lines"
          tabs={[
            {
              id: "client",
              label: "Client and dates",
              content: (
                <>
                  <div className="wk-details">
                    <label className="wk-half">
                      <span>Client</span>
                      <input
                        className="adm-input"
                        maxLength={120}
                        value={quote.client_name}
                        onChange={(e) => change({ client_name: e.target.value })}
                      />
                    </label>
                    <label className="wk-half">
                      <span>Their address and contact</span>
                      <textarea
                        className="adm-input"
                        rows={3}
                        maxLength={600}
                        value={quote.client_details ?? ""}
                        onChange={(e) => change({ client_details: e.target.value })}
                      />
                    </label>
                    <label>
                      <span>Issued on</span>
                      <DateField
                        className="adm-input"
                        required
                        value={quote.issued_on}
                        onChange={(day) => change({ issued_on: day })}
                      />
                    </label>
                    <label>
                      <span>Valid until</span>
                      <DateField
                        className="adm-input"
                        placeholder="No limit"
                        value={quote.valid_until ?? ""}
                        onChange={(day) => change({ valid_until: day || null })}
                      />
                    </label>
                    <label>
                      <span>Currency</span>
                      <Select
                        value={quote.currency}
                        onChange={(v) => change({ currency: v as Quote["currency"] })}
                        options={CURRENCIES.map((c) => ({ value: c, label: c }))}
                      />
                    </label>
                    <label>
                      <span>Tax (%)</span>
                      <NumberInput max={100} value={initial.tax_rate} onChange={(n) => change({ tax_rate: Math.min(100, n) })} />
                    </label>
                    <label>
                      <span>Deposit (%)</span>
                      <NumberInput
                        max={100}
                        step={1}
                        value={initial.deposit_percent}
                        onChange={(n) => change({ deposit_percent: Math.min(100, Math.round(n)) })}
                      />
                    </label>
                  </div>
                  <div className="wk-details-foot">
                    {quote.project_id ? (
                      <Link className="adm-btn" href={`/admin/projects/${projectSlug ?? quote.project_id}`}>
                        Open its project
                      </Link>
                    ) : (
                      <button
                        type="button"
                        className="adm-btn"
                        disabled={!!busy || !quote.lines.length}
                        onClick={async () => {
                          setBusy("project");
                          const res = (await save()) ? await send(URL, "POST", { action: "project", id: quote.id }) : null;
                          setBusy(null);
                          if (res?.ok) router.push(`/admin/projects/${(res.data as { slug: string }).slug}`);
                          else if (res) setError(res.error);
                        }}
                      >
                        {busy === "project" ? "Creating…" : "Start a project from it"}
                      </button>
                    )}
                    <RemoveButton url={`${URL}?id=${quote.id}`} what="devis" then="/admin/projects/quotes" />
                  </div>
                </>
              ),
            },
            {
              id: "wording",
              label: "Wording",
              content: (
                  <div className="wk-details" lang={lang}>
                    <label className="wk-wide">
                      <span>Title</span>
                      <input
                        className="adm-input"
                        maxLength={200}
                        value={words.title}
                        placeholder={quote.texts[from].title}
                        onChange={(e) => setText({ title: e.target.value })}
                      />
                    </label>
                    <label className="wk-wide">
                      <span>Introduction</span>
                      <textarea
                        className="adm-input"
                        rows={3}
                        maxLength={3000}
                        value={words.intro}
                        placeholder={quote.texts[from].intro}
                        onChange={(e) => setText({ intro: e.target.value })}
                      />
                    </label>
                  </div>
              ),
            },
            {
              id: "terms",
              label: "Terms",
              content: (
                  <label lang={lang}>
                    <span className="adm-sr">Terms</span>
                    <textarea
                      className="adm-input"
                      rows={4}
                      maxLength={3000}
                      value={words.terms}
                      placeholder={quote.texts[from].terms || "Delivery time, what is included, what happens with changes"}
                      onChange={(e) => setText({ terms: e.target.value })}
                    />
                  </label>
              ),
            },
          ]}
        />
      </div>

      {/* The total and the PDF stay in view on a phone; a desktop has them above. */}
      <div className="wk-quote-foot adm-phone">
        <p>
          <small>Total</small>
          <strong className="num">{money(sum.gross)}</strong>
        </p>
        <button type="button" className="adm-btn" disabled={!!busy} onClick={() => void pdf(false)}>
          Preview
        </button>
        <button type="button" className="adm-btn" data-primary="" disabled={!!busy} onClick={() => void pdf(true)}>
          {busy === "pdf" ? "Preparing…" : `${LANGS[lang]} PDF`}
        </button>
      </div>
    </div>
  );
}
