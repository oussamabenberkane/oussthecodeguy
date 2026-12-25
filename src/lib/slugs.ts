// Readable addresses for things that are stored under an id. Projects keep their
// slug in the database (db/06.sql); these are the ones worked out on the fly.

/** A devis is addressed by its number: /admin/projects/quotes/d-2026-001. */
export const quoteSlug = (number: string) => number.toLowerCase();

const slugify = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 40)
    .replace(/^-+|-+$/g, "");

/**
 * A visitor has no name until one is given, so the address ends with the start of
 * their id: /admin/visitors/a5d87638, or acme-a5d87638 once labelled. Only that
 * ending is looked up, so an address still works after the label changes.
 */
export function visitorSlug(id: string, name?: string | null): string {
  const code = id.slice(0, 8);
  const words = slugify(name ?? "");
  return words ? `${words}-${code}` : code;
}

/** The ids a visitor address can stand for, or null when it isn't one. A full id works too. */
export function visitorRange(slug: string): [string, string] | null {
  const full = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(slug);
  if (full) return [slug.toLowerCase(), slug.toLowerCase()];
  const code = /(?:^|-)([0-9a-f]{8})$/i.exec(slug)?.[1].toLowerCase();
  return code ? [`${code}-0000-0000-0000-000000000000`, `${code}-ffff-ffff-ffff-ffffffffffff`] : null;
}
