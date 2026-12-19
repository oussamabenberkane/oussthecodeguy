import 'server-only';
import { revalidatePath } from 'next/cache';
import { supabaseAdmin } from './supabase-admin';

export type Locale = 'en' | 'fr' | 'ar';
export type CmsKind = 'page' | 'project' | 'experience' | 'education' | 'skill' | 'link' | 'setting' | 'document';

export function requireCms() {
  const db = supabaseAdmin();
  if (!db) throw new Error('CMS database is not configured');
  return db;
}

export async function listEntries(kind?: CmsKind) {
  const db = requireCms();
  let query = db.from('cms_entries').select('*').order('sort_order').order('updated_at', { ascending: false });
  if (kind) query = query.eq('kind', kind);
  const { data, error } = await query;
  if (error) throw error;
  return data ?? [];
}

export async function saveEntry(id: string, version: string, fields: Record<string, unknown>, publish: boolean) {
  const { data, error } = await requireCms().from("cms_entries")
    .update({ data: fields, status: publish ? "published" : "draft" })
    .eq("id", id).eq("updated_at", version)
    .select().maybeSingle();
  if (error) throw error;
  if (publish && data) revalidatePath("/", "layout");
  return data;
}
