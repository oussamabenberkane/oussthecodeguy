// First-party analytics client — the browser half of /api/track.
//
// Design goals, in order: never break the page (every call is fire-and-forget
// and wrapped in try/catch), never track localhost or automated browsers, and
// follow the existing localStorage conventions (ouss-portfolio-* keys,
// try/catch around storage access).
//
// Identity model:
//   • visitor id (vid)  — localStorage, survives across visits
//   • session id (sid)  — sessionStorage, one per tab/browsing session
// Both are random UUIDs minted here; the server upserts on them, so a reload
// re-sending "start" updates the same rows instead of duplicating.

const VID_KEY = "ouss-portfolio-vid";
const SID_KEY = "ouss-portfolio-sid";
const MS_KEY = "ouss-portfolio-ms"; // time already spent in this session, in ms
const OPT_OUT_KEY = "ouss-portfolio-optout"; // set from the privacy page

// Old single-PDF path kept so cached pages still classify as a CV download.
const CV_PATHS = ["/cven-software.pdf", "/cvfr-software.pdf", "/cvar-software.pdf", "/cven.pdf", "/cvfr.pdf", "/resume-ouss.pdf"];

let initialized = false;
let pageStart = 0;
let earlierMs = 0; // from previous page loads of the same session
let lastSection = "";

function uuid(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `${Date.now().toString(16)}-${Math.random().toString(16).slice(2, 10)}`;
  }
}

/** Read-or-mint an id in the given storage. Returns "" if storage is blocked. */
function ensureId(storage: Storage, key: string): string {
  try {
    let v = storage.getItem(key);
    if (!v) {
      v = uuid();
      storage.setItem(key, v);
    }
    return v;
  } catch {
    return "";
  }
}

/** Current ids without minting — used to tag chat requests. */
export function getTrackIds(): { vid?: string; sid?: string } {
  try {
    return {
      vid: window.localStorage.getItem(VID_KEY) ?? undefined,
      sid: window.sessionStorage.getItem(SID_KEY) ?? undefined,
    };
  } catch {
    return {};
  }
}

/** Has this browser said no to visit statistics? */
export function optedOut(): boolean {
  try {
    return window.localStorage.getItem(OPT_OUT_KEY) === "1";
  } catch {
    return false;
  }
}

/** Turning statistics off also forgets this browser's ids, so nothing links to it later. */
export function setOptOut(off: boolean) {
  try {
    if (off) {
      window.localStorage.setItem(OPT_OUT_KEY, "1");
      window.localStorage.removeItem(VID_KEY);
      window.sessionStorage.removeItem(SID_KEY);
      window.sessionStorage.removeItem(MS_KEY);
    } else {
      window.localStorage.removeItem(OPT_OUT_KEY);
    }
    window.dispatchEvent(new Event(OPT_OUT_KEY));
  } catch {
    // storage is blocked, so there was nothing to remember anyway
  }
}

export function onOptOutChange(listener: () => void) {
  window.addEventListener(OPT_OUT_KEY, listener);
  return () => window.removeEventListener(OPT_OUT_KEY, listener);
}

function trackingEnabled(): boolean {
  if (typeof window === "undefined" || optedOut()) return false;
  const host = window.location.hostname;
  if (host === "localhost" || host === "127.0.0.1" || host === "[::1]") return false;
  if ((navigator as Navigator & { webdriver?: boolean }).webdriver) return false;
  return true;
}

function post(payload: Record<string, unknown>) {
  try {
    const body = JSON.stringify(payload);
    // sendBeacon survives page unload; fetch keepalive is the fallback.
    if (
      navigator.sendBeacon &&
      navigator.sendBeacon("/api/track", new Blob([body], { type: "application/json" }))
    ) {
      return;
    }
    void fetch("/api/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      keepalive: true,
    }).catch(() => {});
  } catch {
    // tracking must never throw into app code
  }
}

/** Log a discrete event (cv_download, contact_click, project_view, …). */
export function trackEvent(type: string, payload?: Record<string, unknown>) {
  if (!initialized || !trackingEnabled()) return;
  const { vid, sid } = getTrackIds();
  if (!vid || !sid) return;
  post({ kind: "event", vid, sid, type, payload });
}

/** Section/workspace views, deduped against the last one reported. */
export function trackSection(section: string) {
  if (!section || section === lastSection) return;
  lastSection = section;
  trackEvent("section_view", { section });
}

/** A case study was opened, from the home page or directly. */
export function trackProject(slug: string) {
  trackEvent("project_view", { slug });
}

/** Classify link clicks globally — one listener instead of edits at every anchor. */
function onDocumentClick(e: MouseEvent) {
  const anchor = (e.target as Element | null)?.closest?.("a[href]");
  if (!(anchor instanceof HTMLAnchorElement)) return;
  const href = anchor.getAttribute("href") ?? "";

  if (anchor.dataset.card) {
    trackEvent("hero_card", { section: anchor.dataset.card });
    return;
  }

  if (href.startsWith("mailto:")) {
    trackEvent("contact_click", { channel: "email" });
    return;
  }
  try {
    const url = new URL(anchor.href, window.location.href);
    if (CV_PATHS.includes(url.pathname) || anchor.hasAttribute("download")) {
      trackEvent("cv_download", { lang: url.pathname.match(/^\/cv(en|fr|ar)(?:-software)?\.pdf$/)?.[1] ?? "en" });
      return;
    }
    if (url.host && url.host !== window.location.host) {
      const h = url.hostname.replace(/^www\./, "");
      const channel = h.includes("github.com")
        ? "github"
        : h.includes("linkedin.com")
          ? "linkedin"
          : h === "x.com" || h.includes("twitter.com")
            ? "x"
            : null;
      if (channel) trackEvent("contact_click", { channel });
      else trackEvent("outbound_click", { host: h });
    }
  } catch {
    // unparseable href — ignore
  }
}

/**
 * Boot the tracker: mint ids, report the session start (with referrer,
 * ?ref= campaign code, and utm params), and install unload + click listeners.
 * Call from the mount effect of every public page; only the first call of a page
 * load does anything.
 */
export function initTracking(mode: string) {
  if (initialized || !trackingEnabled()) return;
  initialized = true;
  pageStart = Date.now();

  const vid = ensureId(window.localStorage, VID_KEY);
  // If a sid already exists, this is a reload of the same session — the server
  // updates the session row instead of counting a fresh visit.
  let resumed = false;
  try {
    resumed = window.sessionStorage.getItem(SID_KEY) !== null;
    if (resumed) earlierMs = Number(window.sessionStorage.getItem(MS_KEY)) || 0;
    // Opened in a new tab from this site: a new session, but not a return visit.
    if (document.referrer && new URL(document.referrer).host === window.location.host) resumed = true;
  } catch {}
  const sid = ensureId(window.sessionStorage, SID_KEY);
  if (!vid || !sid) return;

  const params = new URLSearchParams(window.location.search);
  const utm: Record<string, string> = {};
  for (const [k, v] of params) {
    if (k.startsWith("utm_") && v) utm[k] = v.slice(0, 120);
  }

  post({
    kind: "start",
    vid,
    sid,
    resumed,
    referrer: document.referrer || undefined,
    refCode: params.get("ref")?.slice(0, 80) || undefined,
    utm: Object.keys(utm).length ? utm : undefined,
    path: window.location.pathname,
    mode,
    screen: `${window.innerWidth}x${window.innerHeight}`,
    tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
  });

  document.addEventListener("click", onDocumentClick, { capture: true, passive: true });

  // Report duration whenever the page is hidden (tab switch, close, navigate).
  const reportEnd = () => {
    const { vid: v, sid: s } = getTrackIds();
    if (!v || !s) return;
    const duration = earlierMs + Date.now() - pageStart;
    try {
      window.sessionStorage.setItem(MS_KEY, String(duration));
    } catch {}
    post({ kind: "end", vid: v, sid: s, duration });
  };
  window.addEventListener("pagehide", reportEnd);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") reportEnd();
  });
}
