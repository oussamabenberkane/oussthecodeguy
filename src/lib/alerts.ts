import "server-only";

// Alerts — raised from /api/track, /api/chat and /api/contact when something worth knowing happens:
//   campaign  a tagged application link was opened
//   watchlist a visitor from a watched company's network arrived
//   hot       a visitor's engagement score crossed HOT_THRESHOLD
//   message   someone wrote through the contact popup
//   work      a project deadline or a forgotten timer (see reminders.ts)
//
// Every alert lands in the admin feed. If email is set up (Gmail, or else
// Resend) it is also emailed. (kind, ref) is unique in the table, so a repeat of the same event is
// ignored instead of alerting twice.

import { database } from "./database";
import { alertEmail } from "./email-template";
import { HOT_THRESHOLD, HOT_WINDOW_DAYS, loadSignals, scoreVisitor } from "./engagement";
import { gmailAddress, sendGmail } from "./gmail";

export type AlertKind = "campaign" | "watchlist" | "hot" | "message" | "work";

export interface AlertSettings {
  campaign: boolean;
  watchlist: boolean;
  hot: boolean;
  message: boolean;
  work: boolean;
  email: boolean;
}

export const ALERT_DEFAULTS: AlertSettings = {
  campaign: true,
  watchlist: true,
  hot: true,
  message: true,
  work: true,
  email: true,
};

/** Who alerts are emailed to: ALERT_EMAIL_TO, or the Gmail account itself. */
const recipients = () =>
  (process.env.ALERT_EMAIL_TO || gmailAddress() || "").split(",").map((s) => s.trim()).filter(Boolean);

export function emailConfigured(): boolean {
  return recipients().length > 0 && Boolean(gmailAddress() || process.env.RESEND_API_KEY);
}

export async function getAlertSettings(): Promise<AlertSettings> {
  const db = database();
  if (!db) return ALERT_DEFAULTS;
  try {
    const [row] = await db<{ value: Partial<AlertSettings> }[]>`
      select value from admin_settings where key = 'alerts'`;
    return { ...ALERT_DEFAULTS, ...(row?.value ?? {}) };
  } catch {
    return ALERT_DEFAULTS;
  }
}

export async function saveAlertSettings(next: AlertSettings) {
  const db = database();
  if (!db) throw new Error("Database is not configured");
  await db`insert into admin_settings (key, value) values ('alerts', ${JSON.stringify(next)}::text::jsonb)
    on conflict (key) do update set value = excluded.value`;
}

/** Emails the owner, through Gmail or else Resend. Returns an error message, or null on success. */
export async function sendEmail(mail: Parameters<typeof alertEmail>[0]): Promise<string | null> {
  if (!emailConfigured()) return "Email isn't configured.";
  const { title: subject, replyTo } = mail;
  const { text, html } = alertEmail(mail);
  if (gmailAddress()) {
    return sendGmail({ to: recipients(), subject, text, html, replyTo, fromName: "Portfolio alerts" });
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: process.env.ALERT_EMAIL_FROM || "Portfolio alerts <onboarding@resend.dev>",
        to: recipients(),
        subject,
        text,
        html,
        ...(replyTo ? { reply_to: replyTo } : {}),
      }),
      signal: AbortSignal.timeout(8_000),
    });
    if (res.ok) return null;
    const body = (await res.json().catch(() => null)) as { message?: string } | null;
    return body?.message ?? `Resend answered ${res.status}.`;
  } catch (err) {
    return err instanceof Error ? err.message : "Couldn't reach Resend.";
  }
}

/** Records an alert and emails it. Never throws — alerts must not break tracking. */
export async function raiseAlert(a: {
  kind: AlertKind;
  ref: string;
  title: string;
  body?: string;
  visitorId?: string | null;
  sessionId?: string | null;
  replyTo?: string | null;
}) {
  const db = database();
  if (!db) return;
  try {
    const settings = await getAlertSettings();
    if (!settings[a.kind]) return;
    const [row] = await db<{ id: number }[]>`
      insert into alerts (kind, ref, title, body, visitor_id, session_id)
      values (${a.kind}, ${a.ref}, ${a.title}, ${a.body ?? null}, ${a.visitorId ?? null}, ${a.sessionId ?? null})
      on conflict (kind, ref) do nothing
      returning id::int as id`;
    if (!row || !settings.email || !emailConfigured()) return;
    const err = await sendEmail({
      title: a.title,
      body: a.body,
      quoted: a.kind === "message",
      replyTo: a.replyTo,
    });
    if (!err) await db`update alerts set emailed_at = now() where id = ${row.id}`;
    else console.error("[alerts] email failed:", err);
  } catch (err) {
    console.error("[alerts] raise failed:", err instanceof Error ? err.message : err);
  }
}

/**
 * Raises the "hot" alert once a visitor's score reaches HOT_THRESHOLD, at most
 * once a day each. Call it after anything scoreVisitor() counts. Never throws.
 */
export async function checkHot(sessionId: string | null, visitorId: string) {
  const db = database();
  if (!db) return;
  try {
    const [signals] = await loadSignals(db, HOT_WINDOW_DAYS, visitorId);
    if (!signals) return;
    const scored = scoreVisitor(signals);
    if (scored.score < HOT_THRESHOLD) return;
    const who = scored.label || scored.company || "A visitor";
    const place = [scored.city, scored.country].filter(Boolean).join(", ");
    await raiseAlert({
      kind: "hot",
      ref: `${visitorId}:${new Date().toISOString().slice(0, 10)}`,
      title: `${who} is highly engaged`,
      body: `${scored.reasons.join(", ")}.${place ? ` From ${place}.` : ""}`,
      visitorId,
      sessionId,
    });
  } catch {
    // best-effort
  }
}
