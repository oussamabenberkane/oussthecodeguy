"use client";

import { useEffect, useState } from "react";
import { onPhone } from "../phone";

const MIN_W = 220;
const MAX_W = 520;

type Fields = Record<string, unknown>;
type Entry = { id: string; kind: string; slug: string | null; status: string; data: Fields; updated_at: string; live: boolean; used: boolean };

const LABELS: Record<string, string> = { href: "Link", poster: "Image", fr: "French", ar: "Arabic", projects: "Projects shown beside the job", thesis: "Thesis (Ask Ouss mentions it)", stack: "Technologies", intro: "Introduction (project page)" };

function title(entry: Entry) {
  return String(entry.data.title || entry.data.company || entry.data.name || entry.slug || entry.kind);
}

const IMAGE_FILE = /\.(png|jpe?g|webp|gif|avif)(\?.*)?$/i;
const IMAGE_KEY = /image|poster|photo|cover|logo|avatar|thumbnail/i;
const isImage = (name: string, value: string) =>
  IMAGE_FILE.test(value) || value.startsWith("/api/media/") || (!value && IMAGE_KEY.test(name));

function ImageField({ label, value, change }: { label: string; value: string; change: (next: string) => void }) {
  const [state, setState] = useState<{ busy: boolean; error: string }>({ busy: false, error: "" });
  const [broken, setBroken] = useState(false);

  async function upload(file: File | undefined) {
    if (!file) return;
    setState({ busy: true, error: "" });
    try {
      const body = new FormData();
      body.append("file", file);
      const response = await fetch("/api/admin/cms/media", { method: "POST", body });
      if (response.status === 401) return setState({ busy: false, error: "Session expired. Sign in again in another tab, then retry." });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) return setState({ busy: false, error: result.error || "Upload failed. Please retry." });
      setBroken(false);
      change(result.url);
      setState({ busy: false, error: "" });
    } catch {
      setState({ busy: false, error: "Could not upload. Check your connection and retry." });
    }
  }

  return <div className="cms-image">
    <span className="cms-image-label">{label}</span>
    <div className="cms-image-body">
      <div className="cms-image-frame" data-empty={!value || broken}>
        {value && !broken
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={value} alt={label} onError={() => setBroken(true)} />
          : <span>{value ? "Preview unavailable" : "No image"}</span>}
      </div>
      <div className="cms-image-actions">
        <label className="adm-btn" aria-disabled={state.busy}>
          {state.busy ? "Uploading…" : value ? "Replace image" : "Upload image"}
          <input type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" disabled={state.busy}
            onChange={e => { upload(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
        {!!value && <button type="button" className="adm-btn" onClick={() => { setBroken(false); change(""); }}>Remove</button>}
        <input className="adm-input" dir="ltr" aria-label={label + " path"} placeholder="/projects/example.jpg" value={value}
          onChange={e => { setBroken(false); change(e.target.value); }} />
        {state.error && <small role="alert">{state.error}</small>}
      </div>
    </div>
  </div>;
}

type ProjectOption = { slug: string; title: string };

/** Which projects a job shows, kept in the order they are ticked. */
function ProjectPicker({ value, options, change }: { value: string[]; options: ProjectOption[]; change: (next: string[]) => void }) {
  return <fieldset className="cms-picks">
    <legend>{LABELS.projects}</legend>
    <p>Each one shows its clip and a link to its page. Change the clip, picture or link in the project&apos;s own entry.</p>
    <div>
      {options.map(({ slug, title }) => <label className="cms-check" key={slug}>
        <input type="checkbox" checked={value.includes(slug)}
          onChange={e => change(e.target.checked ? [...value, slug] : value.filter(s => s !== slug))} /> {title}
      </label>)}
    </div>
  </fieldset>;
}

/** An empty item with the same fields, for "Add". */
const blank = (sample: unknown): unknown =>
  sample && typeof sample === "object" ? Object.fromEntries(Object.keys(sample).map(key => [key, ""])) : "";

/** What the public site shows for this entry right now. */
function liveNote(entry: Entry) {
  if (!entry.used) return "The site no longer has a place for this entry, so publishing it changes nothing.";
  if (entry.live && entry.status === "published") return "This version is on the public site.";
  if (entry.live) return "The public site still shows the version you published before. Publish to replace it.";
  return "The public site shows the original version. Publish to replace it with this one.";
}

const preview = (value: unknown): string => {
  if (typeof value === "string") return value.slice(0, 60);
  if (value && typeof value === "object")
    for (const v of Object.values(value)) { const t = preview(v); if (t) return t; }
  return "";
};

function Field({ name, value, change, depth = 0 }: {
  name: string; value: unknown; change: (next: unknown) => void; depth?: number;
}) {
  const label = LABELS[name] ?? name.replace(/_/g, " ").replace(/^./, c => c.toUpperCase());
  if (typeof value === "boolean") {
    return <label className="cms-check"><input type="checkbox" checked={value} onChange={e => change(e.target.checked)} /> {label}</label>;
  }
  if (value && typeof value === "object") {
    const items = Array.isArray(value);
    const count = items ? value.length : Object.keys(value).length;
    const hint = depth > 0 ? preview(value) : "";
    return <details className="cms-group" data-depth={Math.min(depth, 2)} open={depth === 0}>
      <summary>
        <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor"
          strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="m7.5 5 5 5-5 5" /></svg>
        <span className="cms-group-title">{label}</span>
        {hint && <span className="cms-group-hint">{hint}</span>}
        <small>{items ? `${count} ${count === 1 ? "item" : "items"}` : `${count} ${count === 1 ? "field" : "fields"}`}</small>
      </summary>
      <div className="cms-group-body">
        {items
          ? <>
              {value.map((item, i) => <div className="cms-item" key={i}>
                <Field name={label + " " + (i + 1)} value={item} depth={depth + 1}
                  change={next => change(value.map((v, j) => j === i ? next : v))} />
                <button type="button" className="adm-btn" aria-label={`Remove ${label} ${i + 1}`}
                  onClick={() => change(value.filter((_, j) => j !== i))}>Remove</button>
              </div>)}
              <button type="button" className="adm-btn cms-add" onClick={() => change([...value, blank(value[0])])}>Add</button>
            </>
          : Object.entries(value).map(([key, item]) => <Field key={key} name={key} value={item} depth={depth + 1}
              change={next => change({ ...value, [key]: next })} />)}
      </div>
    </details>;
  }
  if (typeof value === "string" && isImage(name, value)) return <ImageField label={label} value={value} change={change} />;
  if (typeof value !== "string") return <p className="cms-static"><span>{label}</span> {String(value)}</p>;
  return <label className="cms-field"><span>{label}</span>
    <textarea className="adm-input" dir="auto" rows={Math.min(10, Math.max(value.split("\n").length, Math.ceil(value.length / 60), 1))}
      value={value} onChange={e => change(e.target.value)} />
  </label>;
}

export default function ContentWorkspace({ initialEntries, missing, projects }: {
  initialEntries: Entry[] | null; missing: number; projects: ProjectOption[];
}) {
  const [entries, setEntries] = useState(initialEntries ?? []);
  const [selected, select] = useState<Entry | undefined>(entries[0]);
  const [query, search] = useState("");
  const [open, setOpen] = useState(true);
  // A phone shows the list or the entry; a desktop shows both.
  const [view, setView] = useState<"list" | "entry">("list");
  const [width, setWidth] = useState(300);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, report] = useState("");
  const original = entries.find(e => e.id === selected?.id);
  const dirty = JSON.stringify(original?.data) !== JSON.stringify(selected?.data);
  const filtered = entries.filter(e =>
    [e.kind, e.slug, e.status, JSON.stringify(e.data)].join(" ").toLowerCase().includes(query.trim().toLowerCase()));

  useEffect(() => {
    const saved = Number(localStorage.getItem("cms-list-width"));
    // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage is only readable after hydration
    if (saved) setWidth(Math.min(MAX_W, Math.max(MIN_W, saved)));
  }, []);

  function resize(next: number) {
    const clamped = Math.min(MAX_W, Math.max(MIN_W, Math.round(next)));
    setWidth(clamped);
    localStorage.setItem("cms-list-width", String(clamped));
  }

  useEffect(() => {
    if (!dirty && !busy) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, busy]);

  async function submit(action: "import" | "save" | "publish" | "restore") {
    setBusy(true);
    report(action === "import" ? "Importing…" : action === "publish" ? "Publishing…" : action === "restore" ? "Restoring…" : "Saving…");
    try {
      const response = await fetch("/api/admin/cms" + (action === "import" ? "/import" : ""), {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, kind: selected?.kind, id: selected?.id, updated_at: selected?.updated_at, data: selected?.data }),
      });
      if (response.status === 401) return report("Session expired. Sign in again in another tab, then retry.");
      const result = await response.json();
      if (!response.ok) return report(result.error || "Request failed. Please retry.");
      if (action === "import") return window.location.reload();
      setEntries(entries.map(e => e.id === result.id ? result : e));
      select(result);
      report(action === "save" ? "Draft saved" : action === "restore" ? "The site is back to the original version" : "Published to the site");
    } catch {
      report("Could not confirm the change. Check your connection and retry.");
    } finally {
      setBusy(false);
    }
  }

  return <main className="cms-shell" data-empty={!entries.length} data-view={view} data-collapsed={!open} data-dragging={dragging}
    style={{ "--cms-w": width + "px" } as React.CSSProperties}>
    <aside className="cms-list">
      <div className="cms-list-head">
        <h2>Portfolio content</h2>
        <button type="button" className="cms-toggle" aria-expanded={open} aria-controls="cms-entries"
          aria-label={open ? "Collapse entry list" : "Expand entry list"} title={open ? "Collapse list" : "Expand list"}
          onClick={() => setOpen(!open)}>
          <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor"
            strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12.5 4.5 7 10l5.5 5.5" /></svg>
        </button>
      </div>
      <div className="cms-list-body" id="cms-entries">
      <input type="search" className="adm-input" aria-label="Search content" placeholder="Search entries" value={query}
        onChange={e => search(e.target.value)} />
      <nav aria-label="Content entries">
        {filtered.map(e => <button key={e.id} disabled={busy} aria-current={selected?.id === e.id}
          onClick={() => {
            if (selected?.id !== e.id) {
              if (dirty && !confirm("Discard unsaved edits?")) return;
              select(e);
              report("");
            }
            setView("entry");
            if (onPhone()) window.scrollTo(0, 0);
          }}>
          <strong>{title(e)}</strong>
          <small>{e.kind} · {!e.live ? "original" : e.status === "published" ? "published" : "unpublished changes"}</small>
        </button>)}
        {!!entries.length && missing > 0 && <button disabled={busy} onClick={() => {
          if (!dirty || confirm("Discard unsaved edits?")) submit("import");
        }}><strong>Add {missing} new {missing === 1 ? "entry" : "entries"}</strong><small>On the site but not in the editor yet</small></button>}
        {!!entries.length && !filtered.length && <p className="adm-empty">No entries match. Try another search.</p>}
      </nav>
      </div>
      {open && <div className="cms-resize" role="separator" aria-orientation="vertical" aria-label="Resize entry list"
        aria-valuemin={MIN_W} aria-valuemax={MAX_W} aria-valuenow={width} tabIndex={0}
        onDoubleClick={() => resize(300)}
        onKeyDown={e => {
          if (e.key === "ArrowRight") resize(width + (getComputedStyle(e.currentTarget).direction === "rtl" ? -16 : 16));
          else if (e.key === "ArrowLeft") resize(width + (getComputedStyle(e.currentTarget).direction === "rtl" ? 16 : -16));
          else return;
          e.preventDefault();
        }}
        onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); setDragging(true); }}
        onPointerMove={e => {
          if (!dragging) return;
          const rect = e.currentTarget.parentElement!.getBoundingClientRect();
          resize(getComputedStyle(e.currentTarget).direction === "rtl" ? rect.right - e.clientX : e.clientX - rect.left);
        }}
        onPointerUp={() => setDragging(false)} onPointerCancel={() => setDragging(false)} />}
    </aside>
    <section className="cms-editor">
      {selected ? <>
        <button type="button" className="adm-btn adm-phone cms-back" data-quiet="" onClick={() => setView("list")}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
          All entries
        </button>
        <header>
          <span className="cms-tags"><small className="adm-pill" data-status={selected.status}>{selected.status}</small><small className="adm-pill">{selected.kind}</small></span>
          <h1>{title(selected) || "Untitled"}</h1>
          <p>{liveNote(original ?? selected)}</p>
        </header>
        <fieldset key={selected.id} disabled={busy} className="cms-fields">
          {Object.entries(selected.data).map(([key, value]) => {
            const change = (next: unknown) => {
              select({ ...selected, data: { ...selected.data, [key]: next } });
              report("");
            };
            return selected.kind === "experience" && key === "projects"
              ? <ProjectPicker key={key} value={value as string[]} options={projects} change={change} />
              : <Field key={key} name={key} value={value} change={change} />;
          })}
        </fieldset>
        <footer>
          <span role="status" data-dirty={dirty}>{message || (dirty ? "Unsaved changes" : "All changes saved")}</span>
          {original?.live && <button className="adm-btn" disabled={busy} onClick={() => {
            if (confirm("Show the original version on the site again? Your edits to this entry will be removed.")) submit("restore");
          }}>Restore original</button>}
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
        <p>Bring your profile, projects, work experience and studies into the editor as drafts.</p>
        <button className="adm-btn" data-primary="" disabled={busy} onClick={() => submit("import")}>Import content</button>
        <p role="status">{message}</p>
      </div>}
    </section>
  </main>;
}
