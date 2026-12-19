import { projectSlug } from '@/lib/case-studies';
import { isCmsAdmin } from '@/lib/cms-auth';
import { requireCms } from '@/lib/cms';
import { profile, projects, experience } from '@/lib/portfolio';
export async function POST(req: Request) {
  if (req.headers.get('origin') !== (process.env.SITE_ORIGIN || new URL(req.url).origin)) return new Response(null, { status: 403 });
  if (!(await isCmsAdmin())) return Response.json({ error: 'Unauthorized' }, { status: 401 });
  const db = requireCms();
  const rows = [
    { kind: 'page', source_key: 'profile', slug: 'home', data: profile },
    ...projects.map((p, i) => ({ kind: 'project', source_key: `project:${p.title}`, slug: projectSlug(p.title), data: p, sort_order: i })),
    ...experience.map((x, i) => ({ kind: 'experience', source_key: `experience:${x.company}:${x.role}`, slug: `${x.company}-${x.role}`.toLowerCase().replace(/[^a-z0-9]+/g, '-'), data: x, sort_order: i })),
  ];
  const entries = rows.map(row => ({sort_order: 0, ...row}));
  const data = await db`insert into cms_entries ${db(entries)}
    on conflict (source_key) do nothing returning id`.catch(() => null);
  if (!data) return Response.json({ error: 'Import failed. Check the CMS migration.' }, { status: 400 });
  return Response.json({ imported: data?.length ?? 0, total: rows.length });
}
