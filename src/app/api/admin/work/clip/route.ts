// /api/admin/work/clip   the sound that plays when a session ends. Admin-cookie gated.
//   GET     the file, or 204 while there is none
//   PUT     replaces it; the body is the file, its name goes in ?name=
//   DELETE  removes it
//
// It is somebody's recording, so it must never be public: it lives in the
// database, not in public/ or in git, and only the signed-in owner can fetch it.

import type { NextRequest } from "next/server";
import { guard, text } from "@/lib/admin-api";
import { notMigrated } from "@/lib/work-data";

export const runtime = "nodejs";

const MAX_BYTES = 2 * 1024 * 1024;
const NAME = "session-end";
const bad = (error: string, status = 400) => Response.json({ error }, { status });

/** The format from the file's own bytes, never from what the browser says it is. */
function sniff(b: Uint8Array): string | null {
  const at = (i: number, s: string) => [...s].every((c, k) => b[i + k] === c.charCodeAt(0));
  if (at(0, "ID3") || (b[0] === 0xff && (b[1] & 0xe6) === 0xe2)) return "audio/mpeg";
  if (at(0, "RIFF") && at(8, "WAVE")) return "audio/wav";
  if (at(0, "OggS")) return "audio/ogg";
  if (at(4, "ftyp")) return "audio/mp4";
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return "audio/webm";
  return null;
}

export async function GET() {
  const g = await guard();
  if (g.res) return g.res;
  try {
    const [row] = await g.db<{ mime: string; bytes: Uint8Array }[]>`select mime, bytes from work_sounds where name = ${NAME}`;
    if (!row) return new Response(null, { status: 204 });
    return new Response(new Uint8Array(row.bytes), {
      headers: { "Content-Type": row.mime, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
    });
  } catch (err) {
    if (notMigrated(err)) return new Response(null, { status: 204 });
    throw err;
  }
}

export async function PUT(req: NextRequest) {
  const g = await guard();
  if (g.res) return g.res;
  if (Number(req.headers.get("content-length")) > MAX_BYTES) return bad("The file is over 2 MB. A few seconds is enough.", 413);
  const bytes = new Uint8Array(await req.arrayBuffer());
  if (bytes.length > MAX_BYTES) return bad("The file is over 2 MB. A few seconds is enough.", 413);
  const mime = sniff(bytes);
  if (!mime) return bad("Use an MP3, WAV, OGG, M4A or WebM file.", 415);
  const file = text(req.nextUrl.searchParams.get("name"), 120) ?? "clip";
  try {
    await g.db`insert into work_sounds (name, file, mime, bytes) values (${NAME}, ${file}, ${mime}, ${Buffer.from(bytes)})
      on conflict (name) do update set file = excluded.file, mime = excluded.mime, bytes = excluded.bytes, updated_at = now()`;
  } catch (err) {
    if (notMigrated(err)) return bad("The database needs an update first: run scripts/apply-admin-migration.mjs.", 503);
    throw err;
  }
  return Response.json({ ok: true });
}

export async function DELETE() {
  const g = await guard();
  if (g.res) return g.res;
  try {
    await g.db`delete from work_sounds where name = ${NAME}`;
  } catch (err) {
    if (!notMigrated(err)) throw err;
  }
  return Response.json({ ok: true });
}
