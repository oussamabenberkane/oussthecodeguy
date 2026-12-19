"use client";

import { useEffect, useState } from "react";

type Fields = Record<string, unknown>;
type Entry = { id: string; kind: string; slug: string | null; status: string; data: Fields; updated_at: string };

function title(entry: Entry) {
  return String(entry.data.title || entry.data.company || entry.data.name || entry.slug || entry.kind);
}

function Field({ name, value, change }: {
  name: string; value: unknown; change: (next: unknown) => void;
}) {
  const label = name.replace(/_/g, " ").replace(/^./, c => c.toUpperCase());
  if (typeof value === "boolean") {
    return <label className="cms-check"><input type="checkbox" checked={value} onChange={e => change(e.target.checked)} /> {label}</label>;
  }
  if (Array.isArray(value)) {
    return <fieldset><legend>{label}</legend>
      {value.map((item, i) => <Field key={i} name={label + " " + (i + 1)} value={item}
        change={next => change(value.map((v, j) => j === i ? next : v))} />)}
    </fieldset>;
  }
  if (value && typeof value === "object") {
    return <fieldset><legend>{label}</legend>
      {Object.entries(value).map(([key, item]) => <Field key={key} name={key} value={item}
        change={next => change({ ...value, [key]: next })} />)}
    </fieldset>;
  }
  if (typeof value !== "string") return <p className="cms-static"><span>{label}</span> {String(value)}</p>;
  return <label className="cms-field"><span>{label}</span>
    <textarea className="adm-input" dir="auto" rows={Math.min(10, Math.max(value.split("\n").length, Math.ceil(value.length / 60), 1))}
      value={value} onChange={e => change(e.target.value)} />
  </label>;
}

export default function ContentWorkspace({ initialEntries }: { initialEntries: Entry[] | null }) {
  const [entries, setEntries] = useState(initialEntries ?? []);
  const [selected, select] = useState<Entry | undefined>(entries[0]);
  const [query, search] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, report] = useState("");
  const original = entries.find(e => e.id === selected?.id);
  const dirty = JSON.stringify(original?.data) !== JSON.stringify(selected?.data);
  const filtered = entries.filter(e =>
    [e.kind, e.slug, e.status, JSON.stringify(e.data)].join(" ").toLowerCase().includes(query.trim().toLowerCase()));

  useEffect(() => {
    if (!dirty && !busy) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, busy]);

  async function submit(action: "import" | "save" | "publish") {
    setBusy(true);
    report(action === "import" ? "Importing…" : action === "publish" ? "Publishing…" : "Saving…");
    try {
      const response = await fetch("/api/admin/cms" + (action === "import" ? "/import" : ""), {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, id: selected?.id, updated_at: selected?.updated_at, data: selected?.data }),
      });
      if (response.status === 401) return report("Session expired. Sign in again in another tab, then retry.");
      const result = await response.json();
      if (!response.ok) return report(result.error || "Request failed. Please retry.");
      if (action === "import") return window.location.reload();
      setEntries(entries.map(e => e.id === result.id ? result : e));
      select(result);
      report(action === "save" ? "Draft saved" : "Published in CMS");
    } catch {
      report("Could not confirm the change. Check your connection and retry.");
    } finally {
      setBusy(false);
    }
  }

  return <main className="cms-shell" data-empty={!entries.length}>
    <aside className="cms-list">
      <h2>Portfolio content</h2>
      <input type="search" className="adm-input" aria-label="Search content" placeholder="Search entries" value={query}
        onChange={e => search(e.target.value)} />
      <nav aria-label="Content entries">
        {filtered.map(e => <button key={e.id} disabled={busy} aria-current={selected?.id === e.id}
          onClick={() => {
            if (selected?.id === e.id || (dirty && !confirm("Discard unsaved edits?"))) return;
            select(e);
            report("");
          }}>
          <strong>{title(e)}</strong>
          <small>{e.kind} · {e.status}</small>
        </button>)}
        {!!entries.length && !filtered.length && <p className="adm-empty">No entries match. Try another search.</p>}
      </nav>
    </aside>
    <section className="cms-editor">
      {selected ? <>
        <header>
          <span className="cms-tags"><small className="adm-pill" data-status={selected.status}>{selected.status}</small><small className="adm-pill">{selected.kind}</small></span>
          <h1>{title(selected) || "Untitled"}</h1>
          <p>Publishing updates the CMS only. The public site still uses its original content.</p>
        </header>
        <fieldset disabled={busy} className="cms-fields">
          {Object.entries(selected.data).map(([key, value]) =>
            <Field key={key} name={key} value={value} change={next => {
              select({ ...selected, data: { ...selected.data, [key]: next } });
              report("");
            }} />)}
        </fieldset>
        <footer>
          <span role="status" data-dirty={dirty}>{message || (dirty ? "Unsaved changes" : "All changes saved")}</span>
          <button className="adm-btn" disabled={busy || !dirty} onClick={() => submit("save")}>Save draft</button>
          <button className="adm-btn" data-primary="" disabled={busy || (!dirty && selected.status === "published")}
            onClick={() => submit("publish")}>Publish</button>
        </footer>
      </> : initialEntries === null ? <div className="cms-empty">
        <h1>Content isn&apos;t available</h1>
        <p>Check the PostgreSQL connection and the CMS migration, then try again.</p>
        <button className="adm-btn" onClick={() => window.location.reload()}>Try again</button>
      </div> : <div className="cms-empty">
        <h1>Import your portfolio</h1>
        <p>Bring your profile, projects and work experience into the editor as drafts.</p>
        <button className="adm-btn" data-primary="" disabled={busy} onClick={() => submit("import")}>Import content</button>
        <p role="status">{message}</p>
      </div>}
    </section>
  </main>;
}
