import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as sendMail } from "@/app/api/admin/email/route";
import { POST as draft } from "@/app/api/admin/email/draft/route";
import { ADMIN_COOKIE, sessionToken } from "@/lib/admin-auth";
import { emailConfigured, sendEmail } from "@/lib/alerts";
import { draftInput, draftInstructions, parseDraft } from "@/lib/email-draft";
import { alertEmail, languageOf, personalEmail, signatureHtml } from "@/lib/email-template";
import { LANGS } from "@/lib/i18n";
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

  it("is asked to stop before the name, which the signature adds", () => {
    expect(draftInstructions("Oussama Benberkane", "2026-12-24")).toContain("name and signature are added below it");
  });
});

describe("the language of an email", () => {
  it.each([
    ["Hi Ana,\n\nThanks for writing. I'm free on Tuesday.", "en"],
    ["Bonjour Ana,\n\nMerci pour votre message. Je suis libre mardi.", "fr"],
    ["مرحبا سارة،\n\nيمكننا استخدام Next.js للمشروع.", "ar"],
    ["Bonjour, je connais The Guardian et Next.js, et le projet est pour vous.", "fr"],
  ])("is read from its words: %j", (body, lang) => {
    expect(languageOf(body, "ar")).toBe(lang);
  });

  it("is the site's language when the words don't say", () => {
    expect(languageOf("Ok !", "fr")).toBe("fr");
    expect(languageOf("")).toBe("en");
  });
});

describe("a personal email", () => {
  const sentAt = new Date("2026-12-24T10:00:00Z");
  const write = (mail: Partial<Parameters<typeof personalEmail>[0]>) =>
    personalEmail({ body: "Hi Ana,\n\nYes.\n\nThanks,", lang: "en", signed: true, ...mail });
  const times = (s: string, part: string) => s.split(part).length - 1;

  it("escapes HTML and keeps paragraphs and lines", () => {
    const { html } = write({ body: "a <b>\nc\n\nd & e", signed: false });
    expect(html).toContain('<p dir="ltr" align="left" style="margin:0 0 1em">a &lt;b&gt;<br>c</p>');
    expect(html).toContain("d &amp; e</p>");
    expect(html).not.toContain("<b>");
  });

  it("carries the signature in the email's language", () => {
    const { text, html } = write({});
    expect(text).toMatch(/^Hi Ana,\n\nYes\.\n\nThanks,\n\n-- \nOussama Benberkane\nFull Stack Engineer · AI & Automation\n/);
    expect(text).toContain("GitLab: https://gitlab.com/oussamabenberkane.pro");
    expect(html).toContain('href="https://www.linkedin.com/in/oussama-benberkane/"');
    expect(html).toContain('href="https://github.com/oussamabenberkane"');
    expect(write({ lang: "fr" }).text).toContain("Ingénieur Full-Stack · IA et automatisation");
    const arabic = write({ lang: "ar", body: "شكرًا،" });
    expect(arabic.text).toContain("أسامة بن بركان");
    expect(arabic.html).toContain('<html lang="ar" dir="rtl">');
    expect(arabic.html).toContain('<table role="presentation" dir="rtl"');
  });

  it("ends with the name alone when the signature is off", () => {
    const { text, html } = write({ signed: false });
    expect(text).toBe("Hi Ana,\n\nYes.\n\nThanks,\n\nOussama Benberkane");
    expect(html).not.toContain("<img");
  });

  it("doesn't repeat a name typed at the end", () => {
    for (const signed of [true, false]) {
      const { text } = write({ body: "Yes.\n\nThanks,\nOussama Benberkane", signed });
      expect(times(text, "Oussama Benberkane")).toBe(1);
      expect(text).toMatch(/^Yes\.\n\nThanks,\n/);
    }
    expect(write({ body: "Yes.\n\nOussama", signed: false }).text).toBe("Yes.\n\nOussama");
  });

  it("quotes the message under the signature, in the language it was written in", () => {
    const { text, html } = write({ quote: { message: "<script>x</script>\n\ntwo", sentAt, lang: "en" } });
    expect(text).toMatch(/GitLab: \S+\n\nOn 24 December 2026, you wrote on my site:\n> <script>x<\/script>\n> \n> two$/);
    expect(html).toContain("&lt;script&gt;x&lt;/script&gt;</p>");
    expect(html).not.toContain("<script");
    expect(write({ quote: { message: "Salut", sentAt, lang: "fr" } }).text).toContain(
      "Le 24 décembre 2026, vous avez écrit",
    );
    const arabic = write({ quote: { message: "مرحبا", sentAt, lang: "ar" } });
    expect(arabic.html).toContain('<div class="quote" dir="rtl"');
    expect(arabic.html).toContain("border-right:2px");
  });
});

describe("an automatic email", () => {
  it("escapes what a stranger typed and turns Arabic right to left", () => {
    const { text, html } = alertEmail({
      title: 'New message from "a"<b>@c.test',
      body: "<img src=x onerror=alert(1)>\n\nمرحبا",
      quoted: true,
      replyTo: '"a"<b>@c.test',
    });
    expect(html).not.toMatch(/<b>|<img src=x/);
    expect(html).toContain("&lt;img src=x onerror=alert(1)&gt;");
    expect(html).toContain('<p dir="rtl" align="right"');
    expect(text).toContain('Reply to this email to answer "a"<b>@c.test.');
    expect(text).toContain("Open the admin: https://oussamabenberkane.com/admin");
  });

  it("leaves out what it doesn't have", () => {
    const { text } = alertEmail({ title: "Acme opened your link" });
    expect(text).toMatch(/^Acme opened your link\n\nOpen the admin: \S+\n\n-- \nOussama Benberkane\n/);
  });
});

it("every email uses only what mail apps support", () => {
  const all = [alertEmail({ title: "Hi", body: "Hi" }).html, ...LANGS.map((lang) => signatureHtml(lang))];
  for (const html of all) {
    expect(html).not.toMatch(/<script|<link|@import|@font-face|url\(|display:(flex|grid)|var\(/);
    for (const [img] of html.matchAll(/<img[^>]*>/g)) expect(img).toMatch(/src="https:\/\/[^"]+".* alt="[^"]+"/);
  }
});

describe("alerts by email", () => {
  it("use Gmail when it is connected, and go to its owner", async () => {
    vi.stubEnv("ALERT_EMAIL_TO", "");
    expect(emailConfigured()).toBe(false);
    connectGmail();
    expect(emailConfigured()).toBe(true);
    expect(await sendEmail({ title: "New message", body: "Hello", replyTo: "ana@b.test" })).toBeNull();
    expect(outbox.sent[0]).toMatchObject({
      to: [{ address: "me@gmail.test" }],
      replyTo: { address: "ana@b.test" },
      subject: "New message",
    });
    expect(outbox.sent[0].text).toContain("Hello");
    expect(outbox.sent[0].html).toContain("Oussama Benberkane");
    vi.unstubAllEnvs();
  });

  it("go through Resend with the same two versions when there is no Gmail", async () => {
    vi.stubEnv("ALERT_EMAIL_TO", "me@b.test");
    vi.stubEnv("RESEND_API_KEY", "test");
    const real = globalThis.fetch;
    let sent: Record<string, unknown> = {};
    globalThis.fetch = async (_url, init) => {
      sent = JSON.parse(String(init?.body));
      return Response.json({ id: "1" });
    };
    try {
      const mail = { title: "New message", body: "Hello", quoted: true, replyTo: "ana@b.test" };
      expect(await sendEmail(mail)).toBeNull();
      expect(sent).toMatchObject({ to: ["me@b.test"], subject: "New message", reply_to: "ana@b.test", ...alertEmail(mail) });
      expect(outbox.sent).toHaveLength(0);
    } finally {
      globalThis.fetch = real;
      vi.unstubAllEnvs();
    }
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
      expect(outbox.sent[0].text).toMatch(
        /^Hi Ana,\n\nYes\.\n\n-- \nOussama Benberkane\n[\s\S]+\n\nOn .+ you wrote on my site:\n> Can we talk on Tuesday\?$/,
      );
      expect(await state(id)).toEqual({ done: true, read: true });
    });

    it("signs in the language of the email, unless the signature is switched off", async () => {
      connectGmail();
      const to = "ana@b.test";
      await post({ to, subject: "Oui", body: "Bonjour Ana,\n\nMerci pour votre message." });
      await post({ to, subject: "Oui", body: "Bonjour Ana,\n\nMerci pour votre message.", signed: false });
      expect(outbox.sent[0].html).toContain('<html lang="fr"');
      expect(outbox.sent[0].text).toContain("Ingénieur Full-Stack");
      expect(outbox.sent[1].text).toBe("Bonjour Ana,\n\nMerci pour votre message.\n\nOussama Benberkane");
    });

    it("quotes an Arabic message from the English site right to left", async () => {
      connectGmail();
      const [m] = await db()`insert into contact_messages (message, reply_to, lang)
        values ('مرحبا أسامة', 'sara@b.test', 'en') returning id::text as id`;
      await post({ id: m.id, subject: "Hi", body: "Hi, thanks for the message." });
      expect(outbox.sent[0].html).toContain('<html lang="en" dir="ltr">');
      expect(outbox.sent[0].html).toContain('<div class="quote" dir="rtl"');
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
