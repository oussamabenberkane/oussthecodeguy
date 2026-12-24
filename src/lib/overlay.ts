// Lays an edit from the content editor over the built-in value. Pure, so it can
// be tested without a database.

/**
 * Keeps the shape of `base`: fields it doesn't have are ignored, and a value of
 * the wrong type falls back to the built-in one. A bad edit can't break a page.
 */
export function overlay<T>(base: T, edit: unknown): T {
  if (edit === undefined || edit === null) return base;
  if (Array.isArray(base)) {
    if (!Array.isArray(edit)) return base;
    const sample = base[0];
    const items =
      sample === undefined || typeof sample === "string"
        ? edit.filter((v) => typeof v === "string" && v.trim())
        : edit.map((v, i) => overlay(base[i] ?? sample, v));
    return items as T;
  }
  if (base && typeof base === "object") {
    if (typeof edit !== "object" || Array.isArray(edit)) return base;
    const fields = edit as Record<string, unknown>;
    return Object.fromEntries(
      Object.entries(base).map(([key, value]) => [key, overlay(value, fields[key])]),
    ) as T;
  }
  return typeof edit === typeof base ? (edit as T) : base;
}

/** An http(s) link or an emptied field; anything else (javascript:, typos) keeps the original. */
export function safeLink(next: string | undefined, original: string | undefined) {
  return !next || /^https?:\/\/[^\s]+$/i.test(next) ? next : original;
}

/** A file on this site ("/projects/x.jpg", "/api/media/<id>") or an emptied field. */
export function safeFile(next: string | undefined, original: string | undefined) {
  return !next || /^\/(?!\/)[^\s?#]+$/.test(next) ? next : original;
}
