// /api/admin/alerts
//   POST {action:"read"}            mark every alert as read
//   POST {action:"test"}            send a test email through Resend
//   PUT  {campaign,watchlist,hot,message,work,email}   save which alerts are on

import type { NextRequest } from "next/server";
import { guard, readBody } from "@/lib/admin-api";
import { emailConfigured, saveAlertSettings, sendEmail } from "@/lib/alerts";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const g = await guard();
  if (g.res) return g.res;
  const body = await readBody(req);

  if (body?.action === "read") {
    await g.db`update alerts set read_at = now() where read_at is null`;
    return Response.json({ ok: true });
  }

  if (body?.action === "test") {
    if (!emailConfigured()) {
      return Response.json(
        { error: "Set GMAIL_USER and GMAIL_APP_PASSWORD on the server, then redeploy." },
        { status: 400 },
      );
    }
    const err = await sendEmail({
      title: "Test alert from your portfolio",
      body: "If you're reading this, email alerts are working.",
    });
    return err ? Response.json({ error: err }, { status: 502 }) : Response.json({ ok: true });
  }

  return Response.json({ error: "Unknown action." }, { status: 400 });
}

export async function PUT(req: NextRequest) {
  const g = await guard();
  if (g.res) return g.res;
  const body = await readBody(req);
  const flag = (v: unknown) => v !== false;
  try {
    await saveAlertSettings({
      campaign: flag(body?.campaign),
      watchlist: flag(body?.watchlist),
      hot: flag(body?.hot),
      message: flag(body?.message),
      work: flag(body?.work),
      email: flag(body?.email),
    });
    return Response.json({ ok: true });
  } catch {
    return Response.json({ error: "Couldn't save the settings." }, { status: 500 });
  }
}
