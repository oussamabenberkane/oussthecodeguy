"use client";

// Starting a devis, and the details every devis carries.

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CURRENCIES, type QuoteProfile } from "@/lib/quote";
import { quoteSlug } from "@/lib/slugs";
import { send } from "../../client";
import { Problem } from "../controls";

const SOURCES = [
  { id: "brief", label: "A client’s brief" },
  { id: "tasks", label: "A project’s tasks" },
  { id: "blank", label: "Nothing, start empty" },
] as const;

/** A number field that can be empty while you type. */
export function NumberInput({
  value,
  onChange,
  ...rest
}: { value: number; onChange: (n: number) => void } & Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "value" | "onChange" | "type"
>) {
  return (
    <input
      type="number"
      min={0}
      step="any"
      className="adm-input num"
      defaultValue={value || ""}
      placeholder="0"
      onChange={(e) => onChange(Number.isFinite(e.target.valueAsNumber) ? Math.max(0, e.target.valueAsNumber) : 0)}
      {...rest}
    />
  );
}

/** A devis from the project's open tasks in one click, then straight to its editor. */
export function QuickQuote({
  project,
  client,
  rate,
  currency,
  open,
}: {
  project: string;
  client: string;
  rate: number;
  currency: string;
  /** Whether there is a task to put on it. */
  open: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lang, setLang] = useState("fr");
  return (
    <div className="wk-quick">
      <button
        type="button"
        className="adm-btn"
        data-primary=""
        disabled={busy || !open}
        onClick={async () => {
          setBusy(true);
          setError(null);
          const res = await send("/api/admin/work/quotes", "POST", { from: "tasks", project, client, lang, currency, rate });
          if (res.ok) return router.push(`/admin/projects/quotes/${quoteSlug((res.data as { number: string }).number)}`);
          setBusy(false);
          setError(res.error);
        }}
      >
        {busy ? "Creating…" : "New devis from open tasks"}
      </button>
      <label>
        <span>Tasks are in</span>
        <select className="adm-select" value={lang} onChange={(e) => setLang(e.target.value)}>
          <option value="fr">French</option>
          <option value="en">English</option>
        </select>
      </label>
      <Problem>{error}</Problem>
    </div>
  );
}

export function NewQuote({
  projects,
  project,
  rate,
  currency,
}: {
  projects: { id: string; name: string; client: string | null }[];
  /** Chosen beforehand when you come from a project. */
  project: string | null;
  rate: number;
  currency: string;
}) {
  const router = useRouter();
  const [value, setValue] = useState({
    from: (project ? "tasks" : "brief") as string,
    project: project ?? projects[0]?.id ?? "",
    client: projects.find((p) => p.id === project)?.client ?? "",
    brief: "",
    lang: "fr",
    currency,
    rate,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (next: Partial<typeof value>) => setValue({ ...value, ...next });

  return (
    <form
      className="wk-details wk-newquote"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        const res = await send("/api/admin/work/quotes", "POST", value);
        if (res.ok) return router.push(`/admin/projects/quotes/${quoteSlug((res.data as { number: string }).number)}`);
        setBusy(false);
        setError(res.error);
      }}
    >
      <fieldset className="wk-modes wk-wide">
        <legend>Start from</legend>
        {SOURCES.map((s) => (
          <label key={s.id}>
            <input type="radio" name="from" checked={value.from === s.id} onChange={() => set({ from: s.id })} />
            <span>{s.label}</span>
          </label>
        ))}
      </fieldset>
      {value.from === "brief" && (
        <label className="wk-wide">
          <span>What the client asked for</span>
          <textarea
            className="adm-input"
            rows={4}
            maxLength={8000}
            required
            value={value.brief}
            onChange={(e) => set({ brief: e.target.value })}
            placeholder="Paste their message or your notes from the call. AI proposes the lines and hours, in French and English."
          />
        </label>
      )}
      {value.from === "tasks" && (
        <label>
          <span>Project</span>
          <select
            className="adm-select"
            value={value.project}
            onChange={(e) =>
              set({
                project: e.target.value,
                client: value.client || (projects.find((p) => p.id === e.target.value)?.client ?? ""),
              })
            }
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <label>
        <span>Client</span>
        <input
          className="adm-input"
          required
          maxLength={120}
          value={value.client}
          onChange={(e) => set({ client: e.target.value })}
          placeholder="Company or person"
        />
      </label>
      <label>
        <span>{value.from === "tasks" ? "The tasks are written in" : "Language to send"}</span>
        <select className="adm-select" value={value.lang} onChange={(e) => set({ lang: e.target.value })}>
          <option value="fr">French</option>
          <option value="en">English</option>
        </select>
      </label>
      <label>
        <span>Price per hour</span>
        <NumberInput value={rate} onChange={(n) => set({ rate: n })} />
      </label>
      <label>
        <span>Currency</span>
        <select className="adm-select" value={value.currency} onChange={(e) => set({ currency: e.target.value })}>
          {CURRENCIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      <div className="wk-wide">
        <button type="submit" className="adm-btn" data-primary="" disabled={busy}>
          {busy ? (value.from === "brief" ? "Reading the brief…" : "Creating…") : "Create devis"}
        </button>
        <Problem>{error}</Problem>
      </div>
    </form>
  );
}

export function ProfileForm({ initial }: { initial: QuoteProfile }) {
  const [value, setValue] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ bad: boolean; text: string } | null>(null);
  const router = useRouter();
  const set = (next: Partial<QuoteProfile>) => {
    setValue({ ...value, ...next });
    setMessage(null);
  };
  const text = (key: "name" | "details" | "legal" | "payment") => ({
    className: "adm-input",
    value: value[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set({ [key]: e.target.value }),
  });
  const number = (key: "rate" | "tax_rate" | "deposit_percent" | "valid_days") => ({
    value: initial[key],
    onChange: (n: number) => set({ [key]: n }),
  });
  return (
    <form
      className="wk-details"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const res = await send("/api/admin/work/quote-profile", "PUT", value);
        setBusy(false);
        setMessage(res.ok ? { bad: false, text: "Saved. New devis start from this." } : { bad: true, text: res.error });
        if (res.ok) router.refresh();
      }}
    >
      <label className="wk-wide">
        <span>Your name or business name</span>
        <input maxLength={120} required {...text("name")} />
      </label>
      <label className="wk-half">
        <span>Address, email and phone</span>
        <textarea rows={4} maxLength={600} {...text("details")} />
      </label>
      <label className="wk-half">
        <span>Registration numbers and tax notice</span>
        <textarea rows={4} maxLength={600} placeholder="NIF, auto-entrepreneur card or SIRET, and any tax notice you must print" {...text("legal")} />
      </label>
      <label>
        <span>Currency</span>
        <select
          className="adm-select"
          value={value.currency}
          onChange={(e) => set({ currency: e.target.value as QuoteProfile["currency"] })}
        >
          {CURRENCIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      <label>
        <span>Price per hour</span>
        <NumberInput {...number("rate")} />
      </label>
      <label>
        <span>Tax (%)</span>
        <NumberInput max={100} {...number("tax_rate")} />
      </label>
      <label>
        <span>Deposit (%)</span>
        <NumberInput max={100} {...number("deposit_percent")} />
      </label>
      <label>
        <span>Valid for (days)</span>
        <NumberInput max={365} {...number("valid_days")} />
      </label>
      <label className="wk-wide">
        <span>How to pay you</span>
        <textarea rows={2} maxLength={600} placeholder="Bank transfer details" {...text("payment")} />
      </label>
      {(["fr", "en"] as const).map((lang) => (
        <label key={lang} className="wk-half">
          <span>Usual terms in {lang === "fr" ? "French" : "English"}</span>
          <textarea
            className="adm-input"
            rows={4}
            maxLength={3000}
            value={value.terms[lang]}
            onChange={(e) => set({ terms: { ...value.terms, [lang]: e.target.value } })}
          />
        </label>
      ))}
      <div className="wk-wide">
        <button type="submit" className="adm-btn" data-primary="" disabled={busy}>
          {busy ? "Saving…" : "Save your details"}
        </button>
        {message && (
          <p className="adm-msg" role="status" data-bad={message.bad ? "" : undefined} data-ok={message.bad ? undefined : ""}>
            {message.text}
          </p>
        )}
      </div>
    </form>
  );
}
