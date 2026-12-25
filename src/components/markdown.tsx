import Image from "next/image";
import { Fragment, type ReactNode } from "react";
import LoopVideo from "@/components/loop-video";
import { MEDIA_REF, mediaKey, type Media, type MediaMap } from "@/lib/chat-media";
import { pathFor, type Lang } from "@/lib/i18n";

/*
  Small, dependency-free markdown renderer for the chat.
  - Builds React elements only (never raw HTML), so model output can't inject markup.
  - Supports: paragraphs, headings, bold, italic, strike, inline code, fenced code,
    links, bare URLs, bullet / numbered / nested lists, blockquotes, rules, tables.
  - `![description](key)` shows an entry of `media`: a card on a line of its own,
    a grid for several in a row, a thumbnail inside text or a table. Other
    addresses show nothing.
  - `partial` is for text that is still being revealed: unclosed `**`, `*`, `` ` ``
    or `[` are closed at the end so half-typed formatting doesn't flash raw symbols.
*/

const SAFE_URL = /^(https?:\/\/|mailto:)/i;
const LIST_ITEM = /^(\s*)([-*+]|\d{1,9}[.)])\s+(.*)$/;
const HEADING = /^(#{1,6})\s+(.*?)\s*#*\s*$/;
const RULE = /^\s*([-*_])(\s*\1){2,}\s*$/;
const TABLE_SEP = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;
const FENCE = /^\s*(```|~~~)\s*([\w+-]*)\s*$/;

type Context = { media: MediaMap; lang: Lang };

const find = ({ media }: Context, address: string): Media | undefined =>
  Object.hasOwn(media, mediaKey(address)) ? media[mediaKey(address)] : undefined;

/* ------------------------------------------------------------------- media */

function Shots({ items, lang }: { items: { media: Media; alt: string }[]; lang: Lang }) {
  const many = items.length > 1;
  return (
    <div className="md-media" data-many={many || undefined}>
      {items.map(({ media, alt }) => {
        const label = alt || media.title;
        const inside = (
          <>
            <span className="md-frame">
              {media.video ? (
                <LoopVideo src={media.video} start={media.start} poster={media.image} label={label} hover={many} />
              ) : (
                <Image src={media.image} alt={label} fill sizes="(max-width: 800px) 100vw, 800px" />
              )}
            </span>
            <span className="md-caption">
              {media.title}
              {media.page && <span aria-hidden="true">↗</span>}
            </span>
          </>
        );
        // A new tab, so the conversation stays open.
        return media.page ? (
          <a key={media.image} className="md-shot" href={pathFor(lang, media.page)} target="_blank" rel="noopener">
            {inside}
          </a>
        ) : (
          <span key={media.image} className="md-shot">
            {inside}
          </span>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ inline */

function isWordChar(ch: string | undefined) {
  return !!ch && /[\p{L}\p{N}]/u.test(ch);
}

function parseInline(src: string, partial: boolean, key: string, ctx: Context): ReactNode[] {
  const out: ReactNode[] = [];
  let buf = "";
  let n = 0;
  const flush = () => {
    if (buf) {
      out.push(buf);
      buf = "";
    }
  };
  const push = (node: ReactNode) => {
    flush();
    out.push(<Fragment key={`${key}-${n++}`}>{node}</Fragment>);
  };

  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    const rest = src.slice(i);

    if (ch === "\\" && i + 1 < src.length && /[\\`*_{}[\]()#+\-.!~|>]/.test(src[i + 1])) {
      buf += src[i + 1];
      i += 2;
      continue;
    }

    if (ch === "\n") {
      push(<br />);
      i += 1;
      continue;
    }

    // inline code
    if (ch === "`") {
      const end = src.indexOf("`", i + 1);
      if (end > i + 1) {
        push(<code>{src.slice(i + 1, end)}</code>);
        i = end + 1;
        continue;
      }
      if (end === -1 && partial) {
        const content = src.slice(i + 1);
        if (content) push(<code>{content}</code>);
        i = src.length;
        continue;
      }
    }

    // bold / strike
    const double = rest.startsWith("**")
      ? "**"
      : rest.startsWith("__") && !isWordChar(src[i - 1])
        ? "__"
        : rest.startsWith("~~")
          ? "~~"
          : "";
    if (double) {
      const end = src.indexOf(double, i + 2);
      const inner = end === -1 ? (partial ? src.slice(i + 2) : null) : src.slice(i + 2, end);
      if (inner !== null && !/^\s/.test(inner)) {
        if (inner) {
          const kids = parseInline(inner, partial && end === -1, `${key}-${n}`, ctx);
          push(double === "~~" ? <del>{kids}</del> : <strong>{kids}</strong>);
        }
        i = end === -1 ? src.length : end + 2;
        continue;
      }
    }

    // italic
    if ((ch === "*" || ch === "_") && src[i + 1] !== ch) {
      const okOpen = ch === "*" || !isWordChar(src[i - 1]);
      if (okOpen && src[i + 1] && !/\s/.test(src[i + 1])) {
        let end = -1;
        for (let j = i + 1; j < src.length; j++) {
          if (src[j] === "\\") {
            j++;
            continue;
          }
          if (
            src[j] === ch &&
            src[j + 1] !== ch &&
            !/\s/.test(src[j - 1]) &&
            (ch === "*" || !isWordChar(src[j + 1]))
          ) {
            end = j;
            break;
          }
        }
        if (end > i + 1) {
          push(<em>{parseInline(src.slice(i + 1, end), false, `${key}-${n}`, ctx)}</em>);
          i = end + 1;
          continue;
        }
        if (end === -1 && partial) {
          const inner = src.slice(i + 1);
          if (inner) push(<em>{parseInline(inner, true, `${key}-${n}`, ctx)}</em>);
          i = src.length;
          continue;
        }
      }
    }

    // ![description](key)
    if (rest.startsWith("![")) {
      const m = MEDIA_REF.exec(rest);
      if (m) {
        const media = find(ctx, m[2]);
        if (media) push(<Image className="md-thumb" src={media.image} alt={m[1] || media.title} width={64} height={36} />);
        i += m[0].length;
        continue;
      }
      if (partial) break; // still arriving
    }

    // [text](url)
    if (ch === "[") {
      const m = /^\[([^\]]+)\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/.exec(rest);
      if (m) {
        const kids = parseInline(m[1], false, `${key}-${n}`, ctx);
        if (SAFE_URL.test(m[2])) {
          push(
            <a href={m[2]} target="_blank" rel="noopener noreferrer">
              {kids}
            </a>,
          );
        } else {
          push(<>{kids}</>);
        }
        i += m[0].length;
        continue;
      }
      if (partial) {
        // `[label](http://par` or `[label` still arriving: show the label only.
        const open = /^\[([^\]]*)\]?(\([^)]*)?$/.exec(rest);
        if (open) {
          if (open[1]) push(<>{parseInline(open[1], true, `${key}-${n}`, ctx)}</>);
          i = src.length;
          continue;
        }
      }
    }

    // bare URL
    if (ch === "h" && !isWordChar(src[i - 1])) {
      const m = /^https?:\/\/[^\s<>()]+/.exec(rest);
      if (m) {
        const url = m[0].replace(/[.,;:!?'"*_]+$/, "");
        push(
          <a href={url} target="_blank" rel="noopener noreferrer">
            {url}
          </a>,
        );
        i += url.length;
        continue;
      }
    }

    // bare email
    if (isWordChar(ch) && !isWordChar(src[i - 1])) {
      const m = /^[\w.+-]+@[\w-]+(?:\.[\w-]+)+/.exec(rest);
      if (m) {
        const mail = m[0].replace(/[.]+$/, "");
        push(<a href={`mailto:${mail}`}>{mail}</a>);
        i += mail.length;
        continue;
      }
    }

    buf += ch;
    i += 1;
  }
  flush();
  return out;
}

/* ------------------------------------------------------------------ blocks */

function splitRow(line: string): string[] {
  let s = line.trim();
  if (s.startsWith("|")) s = s.slice(1);
  if (s.endsWith("|") && !s.endsWith("\\|")) s = s.slice(0, -1);
  const cells: string[] = [];
  let cur = "";
  for (let i = 0; i < s.length; i++) {
    if (s[i] === "\\" && s[i + 1] === "|") {
      cur += "|";
      i++;
    } else if (s[i] === "|") {
      cells.push(cur.trim());
      cur = "";
    } else cur += s[i];
  }
  cells.push(cur.trim());
  return cells;
}

const indentOf = (line: string) => /^\s*/.exec(line)![0].length;

function parseBlocks(lines: string[], partial: boolean, key: string, ctx: Context): ReactNode[] {
  const out: ReactNode[] = [];
  let i = 0;
  let b = 0;

  while (i < lines.length) {
    const line = lines[i];
    const last = (end: number) => partial && end >= lines.length;
    // Children build on this key, so a block isn't remounted while it grows.
    const id = `${key}-${b++}`;

    if (!line.trim()) {
      i++;
      continue;
    }

    // pictures and clips: neighbouring ones share a grid
    if (/^\s*!\[/.test(line)) {
      const items = new Map<string, { media: Media; alt: string }>();
      let j = i;
      let text = line;
      let found = false;
      let more = false; // another one may still follow
      for (;;) {
        const m = MEDIA_REF.exec(text);
        if (m) {
          found = true;
          const media = find(ctx, m[2]);
          if (media) items.set(media.image, { media, alt: m[1] });
          text = text.slice(m[0].length);
          continue;
        }
        if (text.trim()) break;
        let k = j + 1;
        while (k < lines.length && !lines[k].trim()) k++;
        if (k >= lines.length || !MEDIA_REF.test(lines[k])) {
          more = last(k) || (last(k + 1) && lines[k].startsWith("!"));
          j++;
          text = "";
          break;
        }
        j = k;
        text = lines[k];
      }
      if (items.size && !more) out.push(<Shots key={id} items={[...items.values()]} lang={ctx.lang} />);
      if (found) {
        // Words after the last picture carry on as text.
        if (text.trim()) lines[j] = text.replace(/^[\s:–—-]+/, "");
        i = j;
        continue;
      }
      if (last(i + 1)) break; // still arriving
    }

    // fenced code
    const fence = FENCE.exec(line);
    if (fence) {
      const body: string[] = [];
      let j = i + 1;
      while (j < lines.length && !lines[j].trim().startsWith(fence[1])) body.push(lines[j++]);
      out.push(
        <pre key={id}>
          <code>{body.join("\n")}</code>
        </pre>,
      );
      i = j + 1;
      continue;
    }

    // heading
    const heading = HEADING.exec(line);
    if (heading) {
      const Tag = `h${Math.min(heading[1].length + 2, 6)}` as "h3" | "h4" | "h5" | "h6";
      out.push(
        <Tag key={id}>{parseInline(heading[2], last(i + 1), id, ctx)}</Tag>,
      );
      i++;
      continue;
    }

    // rule
    if (RULE.test(line)) {
      out.push(<hr key={id} />);
      i++;
      continue;
    }

    // blockquote
    if (/^\s*>/.test(line)) {
      const quote: string[] = [];
      let j = i;
      while (j < lines.length && /^\s*>/.test(lines[j])) quote.push(lines[j++].replace(/^\s*>\s?/, ""));
      out.push(
        <blockquote key={id}>{parseBlocks(quote, last(j), id, ctx)}</blockquote>,
      );
      i = j;
      continue;
    }

    // table
    if (line.includes("|") && i + 1 < lines.length && TABLE_SEP.test(lines[i + 1]) && lines[i + 1].includes("-")) {
      const head = splitRow(line);
      const align = splitRow(lines[i + 1]).map((c) =>
        /^:-+:$/.test(c) ? "center" : /-:$/.test(c) ? "end" : "start",
      );
      const rows: string[][] = [];
      let j = i + 2;
      while (j < lines.length && lines[j].trim() && lines[j].includes("|")) rows.push(splitRow(lines[j++]));
      const tail = last(j);
      out.push(
        <div className="md-table" key={id}>
          <table>
            <thead>
              <tr>
                {head.map((c, k) => (
                  <th key={k} style={{ textAlign: align[k] ?? "start" }}>
                    {parseInline(c, false, `${id}-h${k}`, ctx)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, ri) => (
                <tr key={ri}>
                  {head.map((_, k) => (
                    <td key={k} style={{ textAlign: align[k] ?? "start" }}>
                      {parseInline(r[k] ?? "", tail && ri === rows.length - 1, `${id}-${ri}-${k}`, ctx)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      i = j;
      continue;
    }

    // list
    const item = LIST_ITEM.exec(line);
    if (item) {
      const base = item[1].length;
      const ordered = /\d/.test(item[2]);
      const start = ordered ? parseInt(item[2], 10) : undefined;
      const items: string[][] = [];
      let j = i;
      while (j < lines.length) {
        const cur = lines[j];
        if (!cur.trim()) {
          // a blank line keeps the list going only if another item follows
          let k = j + 1;
          while (k < lines.length && !lines[k].trim()) k++;
          const next = k < lines.length ? LIST_ITEM.exec(lines[k]) : null;
          if (next && next[1].length >= base && (next[1].length > base || /\d/.test(next[2]) === ordered)) {
            j = k;
            continue;
          }
          break;
        }
        const m = LIST_ITEM.exec(cur);
        if (m && m[1].length === base) {
          if (/\d/.test(m[2]) !== ordered) break;
          items.push([m[3]]);
        } else if (m && m[1].length < base) {
          break;
        } else if (items.length && indentOf(cur) > base) {
          items[items.length - 1].push(cur);
        } else if (items.length && !m && !HEADING.test(cur) && !FENCE.test(cur) && !/^\s*>/.test(cur)) {
          items[items.length - 1].push(cur.trim()); // lazy continuation
        } else break;
        j++;
      }

      const List = ordered ? "ol" : "ul";
      out.push(
        <List key={id} start={ordered && start !== 1 ? start : undefined}>
          {items.map((it, ii) => {
            const [first, ...more] = it;
            const cut = more.length ? Math.min(...more.map(indentOf)) : 0;
            const body = [first, ...more.map((l) => l.slice(cut))];
            const isLast = ii === items.length - 1 && last(j);
            // tight item: a single paragraph renders inline, no <p> wrapper
            const nested = body.length > 1 || LIST_ITEM.test(first) ? parseBlocks(body, isLast, `${id}-${ii}`, ctx) : null;
            return (
              <li key={ii}>
                {nested ?? parseInline(first, isLast, `${id}-${ii}`, ctx)}
              </li>
            );
          })}
        </List>,
      );
      i = j;
      continue;
    }

    // paragraph: runs until a blank line or the start of another block
    const para: string[] = [line];
    let j = i + 1;
    while (
      j < lines.length &&
      lines[j].trim() &&
      !HEADING.test(lines[j]) &&
      !FENCE.test(lines[j]) &&
      !LIST_ITEM.test(lines[j]) &&
      !RULE.test(lines[j]) &&
      !MEDIA_REF.test(lines[j]) &&
      !/^\s*>/.test(lines[j]) &&
      !(lines[j].includes("|") && j + 1 < lines.length && TABLE_SEP.test(lines[j + 1]))
    ) {
      para.push(lines[j++]);
    }
    out.push(<p key={id}>{parseInline(para.join("\n"), last(j), id, ctx)}</p>);
    i = j;
  }
  return out;
}

const NONE: MediaMap = {};

export function Markdown({
  text,
  partial = false,
  media = NONE,
  lang = "en",
}: {
  text: string;
  partial?: boolean;
  media?: MediaMap;
  lang?: Lang;
}) {
  const lines = text.replace(/\r\n?/g, "\n").replace(/\t/g, "    ").split("\n");
  return <div className="p2-md">{parseBlocks(lines, partial, "md", { media, lang })}</div>;
}
