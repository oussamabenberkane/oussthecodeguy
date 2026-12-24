import 'server-only';
import { revalidatePath } from 'next/cache';
import { database } from './database';
import { overlay } from './overlay';
import { builtinEntries } from './site-content';

export type Locale = 'en' | 'fr' | 'ar';
export type CmsKind = 'page' | 'project' | 'experience' | 'education' | 'skill' | 'link' | 'setting' | 'document';

export function requireCms() {
  const db = database();
  if (!db) throw new Error('CMS database is not configured');
  return db;
}

export async function listEntries(kind?: CmsKind) {
  const db = requireCms();
  const rows = await db<Row[]>`
    select ${columns(db)} from cms_entries
    ${kind ? db`where kind = ${kind}` : db``} order by sort_order, updated_at desc`;
  return rows.map(toEntry);
}

type Fields = Record<string, unknown>;
type Row = { id: string; kind: string; slug: string | null; status: string; data: Fields; updated_at: string;
  source_key: string | null; live: boolean; edited: boolean };
export type CmsEntry = Pick<Row, 'id' | 'kind' | 'slug' | 'status' | 'data' | 'updated_at' | 'live'> & {
  /** False for entries whose built-in project or job no longer exists: the site has nowhere to show them. */
  used: boolean;
};

const columns = (db: ReturnType<typeof requireCms>) => db`id, kind, slug, status, data, updated_at::text as updated_at,
  source_key, published_data is not null as live, (updated_at <> created_at or published_data is not null) as edited`;
const builtin = (key: string | null) => builtinEntries.find(e => e.source_key === key)?.data as Fields | undefined;

// What the editor shows: the built-in content with this entry's edits over it, so
// a field added to the site later appears here without importing anything again.
function toEntry({ source_key, edited, ...row }: Row): CmsEntry {
  const base = builtin(source_key);
  return { ...row, used: !!base, data: base ? overlay(base, edited ? row.data : undefined) : row.data };
}

/** Built-in entries that have no row yet, such as a project added in code after the import. */
export async function missingEntries() {
  const have = await requireCms()<{ source_key: string }[]>`select source_key from cms_entries where source_key is not null`;
  const keys = new Set(have.map(r => r.source_key));
  return builtinEntries.filter(e => !keys.has(e.source_key));
}

/** The site goes back to the built-in version. Earlier publications stay in cms_revisions. */
export async function restoreEntry(id: string, version: string) {
  const db = requireCms();
  const [row] = await db<Row[]>`update cms_entries
    set data = '{}'::jsonb, published_data = null, published_at = null, status = 'draft'
    where id = ${id} and updated_at = ${version} returning ${columns(db)}`;
  if (row) revalidatePath("/", "layout");
  return row && toEntry(row);
}

export async function saveEntry(id: string, version: string, fields: Record<string, unknown>, publish: boolean) {
  const db = requireCms();
  const [row] = await db<Row[]>`update cms_entries
    set data = ${JSON.stringify(fields)}::text::jsonb, status = ${publish ? 'published' : 'draft'}
    where id = ${id} and updated_at = ${version} returning ${columns(db)}`;
  if (publish && row) revalidatePath("/", "layout");
  return row && toEntry(row);
}
