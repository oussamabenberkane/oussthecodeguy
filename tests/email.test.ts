import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as sendMail } from "@/app/api/admin/email/route";
import { POST as draft } from "@/app/api/admin/email/draft/route";
import { ADMIN_COOKIE, sessionToken } from "@/lib/admin-auth";
import { emailConfigured, sendEmail } from "@/lib/alerts";
import { draftInput, parseDraft, quoted, toHtml } from "@/lib/email-draft";
import { db, hasDatabase, request } from "./helpers";
import { jar } from "./setup";

const outbox = vi.hoisted(() => ({ sent: [] as Record<string, unknown>[], fail: "" }));
vi.mock("nodemailer", () => ({
  default: {
    createTransport: () => ({
      sendMail: async (mail: Record<string, unknown>) => {
        if (outbox.fail) throw Object.assign(new Error("refused"), { code: outbox.fail });
        outbox.sent.push(mail);
      },
    }),
  },
}));

const connectGmail = () => {
  process.env.GMAIL_USER = "me@gmail.test";
  process.env.GMAIL_APP_PASSWORD = "abcd efgh ijkl mnop";
};
beforeEach(() => {
  outbox.sent = [];
  outbox.fail = "";
});
afterEach(() => {
  for (const key of ["GMAIL_USER", "GMAIL_APP_PASSWORD", "AI_GATEWAY_API_KEY"]) delete process.env[key];
});

describe("the AI's answer", () => {
  it.each([
    ["Subject: Tuesday call\n\nHi Ana,\n\nThanks.", "Tuesday call"],
    ["**Subject:** Tuesday call\n\nHi Ana,\n\nThanks.", "Tuesday call"],
    ["**Subject: Tuesday call**\r\n\r\nHi Ana,\r\n\r\nThanks.", "Tuesday call"],
    ["```\nSubject: Tuesday call\n\nHi Ana,\n\nThanks.\n```", "Tuesday call"],
    ["Objet : Appel de mardi\n\nHi Ana,\n\nThanks.", "Appel de mardi"],
    ["الموضوع: مكالمة الثلاثاء\n\nHi Ana,\n\nThanks.", "مكالمة الثلاثاء"],
    ["Hi Ana,\n\nThanks.", ""],
  ])("is split into subject and email: %j", (answer, subject) => {
    expect(parseDraft(answer)).toEqual({ subject, body: "Hi Ana,\n\nThanks." });
  });

  it("is refused when there is no email in it", () => {
    expect(parseDraft("")).toBeNull();
    expect(parseDraft("Subject: Hello")).toBeNull();
  });

  it("is asked for with the notes last", () => {
    expect(draftInput("ok tuesday")).toBe('Notes:\n"""\nok tuesday\n"""');
    expect(draftInput("ok", "Call", "Can we talk?")).toMatch(/Can we talk\?[\s\S]*Call[\s\S]*ok/);
  });
});

describe("the email's layout", () => {
  it("escapes HTML and keeps paragraphs and lines", () => {
    expect(toHtml("a <b>\nc\n\nd & e")).toBe(
      '<p dir="auto" style="margin:0 0 1em">a &lt;b&gt;<br>c</p>\n<p dir="auto" style="margin:0 0 1em">d &amp; e</p>',
    );
  });

  it("quotes the message, in the language it was written in", () => {
    const sentAt = new Date("2026-12-24T10:00:00Z");
    expect(quoted("Hi\n\nthere", sentAt, "en")).toBe("On 24 December 2026, you wrote on my site:\n> Hi\n> \n> there");
    expect(quoted("Salut", sentAt, "fr")).toContain("Le 24 décembre 2026, vous avez écrit");
    const html = toHtml("Hello", quoted("<script>x</script>\n\ntwo", sentAt, "en"));
    expect(html).toContain("&lt;script&gt;x&lt;/script&gt;</p>");
    expect(html).not.toContain("&gt; ");
  });
});

describe("alerts by email", () => {
  it("use Gmail when it is connected, and go to its owner", async () => {
    vi.stubEnv("ALERT_EMAIL_TO", "");
    expect(emailConfigured()).toBe(false);
    connectGmail();
    expect(emailConfigured()).toBe(true);
    expect(await sendEmail("New message", "Hello", "ana@b.test")).toBeNull();
    expect(outbox.sent[0]).toMatchObject({
      to: [{ address: "me@gmail.test" }],
      replyTo: { address: "ana@b.test" },
      subject: "New message",
    });
    vi.unstubAllEnvs();
  });
});

describe.skipIf(!hasDatabase)("the composer", () => {
  const post = (body: unknown) => sendMail(request("/api/admin/email", body));
  const newMessage = async (reply: string | null) => {
    const [m] = await db()`insert into contact_messages (message, reply_to, lang)
      values ('Can we talk on Tuesday?', ${reply}, 'en') returning id::text as id`;
    await db()`insert into alerts (kind, ref, title) values ('message', ${`message:${m.id}`}, 'New message')`;
    return m.id as string;
  };
  const state = async (id: string) =>
    (await db()`select m.done_at is not null as done, a.read_at is not null as read
      from contact_messages m join alerts a on a.ref = 'message:' || m.id where m.id = ${id}`)[0];

  it("needs a signed-in owner", async () => {
    connectGmail();
    expect((await post({ to: "a@b.test", subject: "Hi", body: "Hi" })).status).toBe(401);
    expect((await draft(request("/api/admin/email/draft", { text: "hi" }))).status).toBe(401);
    expect(outbox.sent).toHaveLength(0);
  });

  describe("for the owner", () => {
    beforeEach(() => void jar.set(ADMIN_COOKIE, sessionToken()!));

    it("answers the address on file, quotes the message and marks it done", async () => {
      connectGmail();
      const id = await newMessage("ana@b.test");
      const res = await post({ id, to: "someone-else@b.test", subject: "Tuesday\nBcc: x@y.test", body: "Hi Ana,\n\nYes." });
      expect(res.status).toBe(200);
      expect(outbox.sent).toHaveLength(1);
      expect(outbox.sent[0]).toMatchObject({
        from: { name: "Oussama Benberkane", address: "me@gmail.test" },
        to: [{ address: "ana@b.test" }],
        subject: "Tuesday Bcc: x@y.test",
      });
      expect(outbox.sent[0].text).toMatch(/^Hi Ana,\n\nYes\.\n\nOn .+ you wrote on my site:\n> Can we talk on Tuesday\?$/);
      expect(await state(id)).toEqual({ done: true, read: true });
    });

    it("leaves the message open when Gmail refuses", async () => {
      connectGmail();
      outbox.fail = "EAUTH";
      const id = await newMessage("ana@b.test");
      const res = await post({ id, subject: "Hi", body: "Hi" });
      expect(res.status).toBe(502);
      expect((await res.json()).error).toContain("refused the sign-in");
      expect(await state(id)).toEqual({ done: false, read: false });
      outbox.fail = "ECONNECTION"; // may have gone out: don't claim it hasn't
      expect((await (await post({ id, subject: "Hi", body: "Hi" })).json()).error).toContain("Check your Sent folder");
    });

    it("won't send without an address, a subject, an email or a Gmail account", async () => {
      const to = "a@b.test";
      expect((await post({ to, subject: "Hi", body: "Hi" })).status).toBe(502);
      connectGmail();
      for (const body of [
        { to: "", subject: "Hi", body: "Hi" },
        { to: "a@b.test,c@d.test", subject: "Hi", body: "Hi" },
        { to, subject: " ", body: "Hi" },
        { to, subject: "Hi", body: "" },
        { id: await newMessage(null), to, subject: "Hi", body: "Hi" },
      ]) {
        expect((await post(body)).status, JSON.stringify(body)).toBe(400);
      }
      expect((await post({ id: "999999", subject: "Hi", body: "Hi" })).status).toBe(404);
      expect(outbox.sent).toHaveLength(0);
    });

    it("gives the AI the message being answered and returns its draft", async () => {
      process.env.AI_GATEWAY_API_KEY = "test";
      const id = await newMessage("ana@b.test");
      const real = globalThis.fetch;
      const asked: { instructions: string; input: string }[] = [];
      const answer = (text: string, status = "completed") => {
        globalThis.fetch = async (_url, init) => {
          asked.push(JSON.parse(String(init?.body)));
          return Response.json({ status, output: [{ type: "message", content: [{ type: "output_text", text }] }] });
        };
      };
      const ask = (body: unknown) => draft(request("/api/admin/email/draft", body));
      try {
        answer("Subject: Tuesday works\n\nHi Ana,\n\nTuesday works.");
        const res = await ask({ id, text: "yes tuesday" });
        expect(await res.json()).toEqual({ subject: "Tuesday works", body: "Hi Ana,\n\nTuesday works." });
        expect(asked[0].input).toContain("Can we talk on Tuesday?");
        expect(asked[0].input).toContain("yes tuesday");
        answer("Subject: Tuesday works\n\nHi An", "incomplete");
        expect((await ask({ text: "yes" })).status).toBe(502);
        expect((await ask({ text: " " })).status).toBe(400);
      } finally {
        globalThis.fetch = real;
      }
    });
  });
});
