import 'server-only';
import { revalidatePath } from 'next/cache';
import { database } from './database';

export type Locale = 'en' | 'fr' | 'ar';
export type CmsKind = 'page' | 'project' | 'experience' | 'education' | 'skill' | 'link' | 'setting' | 'document';

export function requireCms() {
  const db = database();
  if (!db) throw new Error('CMS database is not configured');
  return db;
}

export async function listEntries(kind?: CmsKind) {
  const db = requireCms();
  return db<{ id: string; kind: string; slug: string | null; status: string; data: Record<string, unknown>; updated_at: string }[]>`
    select id, kind, slug, status, data, updated_at::text as updated_at from cms_entries
    ${kind ? db`where kind = ${kind}` : db``} order by sort_order, updated_at desc`;
}

export async function saveEntry(id: string, version: string, fields: Record<string, unknown>, publish: boolean) {
  const [data] = await requireCms()`update cms_entries
    set data = ${JSON.stringify(fields)}::text::jsonb, status = ${publish ? 'published' : 'draft'}
    where id = ${id} and updated_at = ${version} returning *, updated_at::text as updated_at`;
  if (publish && data) revalidatePath("/", "layout");
  return data;
}
