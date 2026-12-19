import { isCmsAdmin } from "@/lib/cms-auth";
import { requireCms } from "@/lib/cms";
import type { NextRequest } from "next/server";

const MAX_BYTES = 4 * 1024 * 1024; // Vercel request bodies cap at ~4.5 MB

// Identify the format from the file's own bytes, never from the client's claim.
function sniff(b: Uint8Array): string | null {
  const at = (i: number, s: string) => [...s].every((c, k) => b[i + k] === c.charCodeAt(0));
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && at(1, "PNG")) return "image/png";
  if (at(0, "GIF8")) return "image/gif";
  if (at(0, "RIFF") && at(8, "WEBP")) return "image/webp";
  if (at(4, "ftyp") && (at(8, "avif") || at(8, "avis"))) return "image/avif";
  return null;
}

export async function POST(req: NextRequest) {
  if (req.headers.get("origin") !== (process.env.SITE_ORIGIN || req.nextUrl.origin)) return new Response(null, { status: 403 });
  if (!(await isCmsAdmin())) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return Response.json({ error: "Choose an image to upload." }, { status: 400 });
  if (file.size > MAX_BYTES) return Response.json({ error: "Image is over 4 MB. Compress it and try again." }, { status: 413 });
  const bytes = new Uint8Array(await file.arrayBuffer());
  const mime = sniff(bytes);
  if (!mime) return Response.json({ error: "Use a JPEG, PNG, WebP, GIF or AVIF image." }, { status: 415 });
  try {
    const [row] = await requireCms()`insert into cms_media_files (filename, mime_type, size, bytes)
      values (${file.name.slice(0, 200)}, ${mime}, ${bytes.length}, ${Buffer.from(bytes)}) returning id`;
    return Response.json({ url: `/api/media/${row.id}` });
  } catch {
    return Response.json({ error: "Upload failed. Check the media migration (db/03.sql) and retry." }, { status: 503 });
  }
}
