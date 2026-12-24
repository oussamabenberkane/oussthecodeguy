import "server-only";

// Sends email from the owner's own Gmail account, so replies come from the
// address people know and Gmail keeps a copy in Sent. It needs an app password
// (Google Account > Security > App passwords), not the account's password.

import nodemailer from "nodemailer";
import { profile } from "./portfolio";

function account() {
  const user = process.env.GMAIL_USER?.trim();
  // Google shows app passwords in groups of four; the spaces aren't part of them.
  const pass = process.env.GMAIL_APP_PASSWORD?.replace(/\s/g, "");
  return user && pass ? { user, pass } : null;
}

/** The address email is sent from, or null while sending isn't set up. */
export const gmailAddress = (): string | null => account()?.user ?? null;

/** Sends one email. Returns an error message, or null on success. */
export async function sendGmail(mail: {
  to: string[];
  subject: string;
  text: string;
  html?: string;
  replyTo?: string | null;
  fromName?: string;
}): Promise<string | null> {
  const auth = account();
  if (!auth) return "Sending isn't set up. Add GMAIL_USER and GMAIL_APP_PASSWORD on the server.";
  const transport = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth,
    connectionTimeout: 8_000,
    greetingTimeout: 8_000,
    socketTimeout: 15_000,
  });
  // Addresses go in as objects, so one that contains a comma can't become two.
  const address = (a: string, name = "") => ({ name, address: a });
  try {
    await transport.sendMail({
      from: address(auth.user, mail.fromName ?? profile.name),
      to: mail.to.map((a) => address(a)),
      ...(mail.replyTo ? { replyTo: address(mail.replyTo) } : {}),
      subject: mail.subject,
      text: mail.text,
      html: mail.html,
    });
    return null;
  } catch (err) {
    const code = (err as { code?: string }).code ?? "";
    console.error("[gmail] send failed:", code || (err instanceof Error ? err.name : "unknown"));
    if (code === "EAUTH") return "Gmail refused the sign-in. Check GMAIL_USER and GMAIL_APP_PASSWORD.";
    if (["EENVELOPE", "EMESSAGE"].includes(code)) return "Gmail refused the email or its address. Nothing was sent.";
    if (code === "EDNS") return "Couldn't reach Gmail. Nothing was sent.";
    // Anything else can also happen after Gmail has accepted the email.
    return "Gmail didn't confirm the email. Check your Sent folder before you try again.";
  }
}
