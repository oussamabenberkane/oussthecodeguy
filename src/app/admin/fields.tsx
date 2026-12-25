"use client";

// The admin's own dropdown, date picker and time field, in place of the browser's.
// They take their colours from the page around them (fields.css), work from the
// keyboard, and go inside a <label> like the elements they replace. With a `name`
// they also send their value with a form.

import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { addDays, dayLabel, parseClock } from "@/lib/work";
import { dayKey } from "@/lib/timezone";

const EDGE = 8;

/** About how tall it is, and how wide when that is fixed. A list takes the room there is. */
interface Size {
  height: number;
  width?: number;
}

/** Under the field, or over it when there is more room there. Fixed, so no pane cuts it off. */
function place(field: HTMLElement, pop: HTMLElement, { height, width = 0 }: Size) {
  const at = field.getBoundingClientRect();
  const across = document.documentElement.clientWidth;
  const below = window.innerHeight - at.bottom - EDGE * 2;
  const above = at.top - EDGE * 2;
  const up = below < height && above > below;
  const right = at.left + at.width / 2 > across / 2;
  const inside = (from: number) => Math.max(EDGE, Math.min(from, across - EDGE - width));
  const side = inside(right ? across - at.right : at.left);
  Object.assign(pop.style, {
    top: up ? "auto" : `${at.bottom + 4}px`,
    bottom: up ? `${window.innerHeight - at.top + 4}px` : "auto",
    left: right ? "auto" : `${side}px`,
    right: right ? `${side}px` : "auto",
    maxWidth: `${Math.min(width || 448, across - side - EDGE)}px`,
    minWidth: `${Math.min(at.width, across - EDGE * 2)}px`,
    maxHeight: `${Math.max(120, up ? above : below)}px`,
  });
}

/** What opens under a field: where it goes, and whether it is open. */
function usePop<F extends HTMLElement>({ height, width }: Size) {
  const id = useId();
  const field = useRef<F>(null);
  const pop = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const follow = (e: Event) => {
      if (e.target instanceof Node && pop.current?.contains(e.target)) return;
      if (field.current && pop.current) place(field.current, pop.current, { height, width });
    };
    window.addEventListener("scroll", follow, true);
    window.addEventListener("resize", follow);
    return () => {
      window.removeEventListener("scroll", follow, true);
      window.removeEventListener("resize", follow);
    };
  }, [open, height, width]);
  return {
    id,
    field,
    pop,
    open,
    show: () => pop.current?.showPopover(),
    hide: () => pop.current?.hidePopover(),
    props: {
      ref: pop,
      id,
      onBeforeToggle: (e: { newState: string }) => {
        const opens = e.newState === "open";
        if (opens && field.current && pop.current) place(field.current, pop.current, { height, width });
        setOpen(opens);
      },
      // Inside a <label>, a click in here would press the field again.
      onClick: (e: { preventDefault: () => void }) => e.preventDefault(),
    },
  };
}

interface Shared {
  /** Leave `value` out and give `defaultValue` to let the field keep its own. */
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  name?: string;
  /** Sends the form as soon as something is picked. */
  submit?: boolean;
  disabled?: boolean;
  className?: string;
  title?: string;
  "aria-label"?: string;
}

function useValue({ value, defaultValue = "", onChange, submit }: Shared) {
  const [own, setOwn] = useState(defaultValue);
  const set = (next: string, form?: HTMLFormElement | null) => {
    // The hidden input has to hold the new value before the form is sent.
    flushSync(() => setOwn(next));
    onChange?.(next);
    if (submit) form?.requestSubmit();
  };
  return [value ?? own, set] as const;
}

const Chevron = () => (
  <svg className="fld-icon" viewBox="0 0 12 12" aria-hidden="true">
    <path d="M2 4l4 4 4-4" />
  </svg>
);

// ── dropdown ─────────────────────────────────────────────────────────────────

export interface Option {
  value: string;
  label: string;
  /** A quiet word at the end of the row. */
  hint?: string;
}

/** A record of labels, such as STATUSES, as options. */
export const toOptions = (labels: Record<string, string>): Option[] =>
  Object.entries(labels).map(([value, label]) => ({ value, label }));

export function Select({
  options,
  children,
  className = "adm-select",
  ...rest
}: Shared & {
  options: Option[];
  /** Shown in the field instead of the chosen label. */
  children?: ReactNode;
}) {
  const [value, set] = useValue(rest);
  const { id, field, pop, open, show, hide, props } = usePop<HTMLButtonElement>({
    height: Math.min(320, options.length * 38 + 12),
  });
  const chosen = options.findIndex((o) => o.value === value);
  const [active, setActive] = useState(0);
  const typed = useRef({ text: "", at: 0 });

  useEffect(() => {
    if (open) pop.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [open, active, pop]);

  const pick = (i: number) => {
    hide();
    if (options[i] && options[i].value !== value) set(options[i].value, field.current?.form);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (!open) {
      if (![" ", "Enter", "ArrowDown", "ArrowUp"].includes(e.key)) return;
      e.preventDefault();
      return show();
    }
    const last = options.length - 1;
    const to = { ArrowDown: Math.min(last, active + 1), ArrowUp: Math.max(0, active - 1), Home: 0, End: last }[e.key];
    if (to !== undefined) setActive(to);
    else if (e.key === "Enter" || e.key === " ") pick(active);
    else if (e.key === "Tab") return hide();
    else if (e.key.length === 1) {
      // Typing goes to the next option that starts with it.
      const now = e.timeStamp;
      const text = (now - typed.current.at < 700 ? typed.current.text : "") + e.key.toLowerCase();
      typed.current = { text, at: now };
      const from = text.length > 1 ? active : active + 1;
      const order = options.map((_, i) => (from + i) % options.length);
      const found = order.find((i) => options[i].label.toLowerCase().startsWith(text));
      if (found !== undefined) setActive(found);
    } else return;
    e.preventDefault();
  };

  return (
    <>
      <button
        ref={field}
        type="button"
        role="combobox"
        className={`fld ${className}`}
        disabled={rest.disabled}
        title={rest.title}
        aria-label={rest["aria-label"]}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={id}
        aria-activedescendant={open ? `${id}-${active}` : undefined}
        popoverTarget={id}
        onKeyDown={onKeyDown}
        // Firefox presses a button when Space comes up, even if going down was handled.
        onKeyUp={(e) => e.key === " " && e.preventDefault()}
      >
        {children ?? <span className="fld-value">{options[chosen]?.label ?? "Choose"}</span>}
        <Chevron />
      </button>
      {rest.name && <input type="hidden" name={rest.name} value={value} />}
      <div
        {...props}
        popover="auto"
        role="listbox"
        className="fld-pop fld-list"
        onBeforeToggle={(e) => {
          if (e.newState === "open") setActive(Math.max(0, chosen));
          props.onBeforeToggle(e);
        }}
      >
        {options.map((o, i) => (
          <div
            key={o.value}
            id={`${id}-${i}`}
            role="option"
            aria-selected={i === chosen}
            data-active={i === active || undefined}
            onPointerMove={() => i !== active && setActive(i)}
            onClick={() => pick(i)}
          >
            <span>{o.label}</span>
            {o.hint && <small className="num">{o.hint}</small>}
          </div>
        ))}
      </div>
    </>
  );
}

// ── date ─────────────────────────────────────────────────────────────────────

const WEEK = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const QUICK = {
  ahead: [["Today", 0], ["Tomorrow", 1], ["In a week", 7]],
  back: [["Today", 0], ["Yesterday", -1]],
} as const;

const weekday = (day: string) => new Date(`${day}T00:00:00Z`).getUTCDay();
const monthName = (day: string) =>
  new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));
const longDay = (day: string) =>
  new Intl.DateTimeFormat("en-GB", { dateStyle: "full", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));

/** The same day `n` months on, or that month's last day when it is shorter. */
function addMonths(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number);
  const last = new Date(Date.UTC(y, m + n, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + n, Math.min(d, last))).toISOString().slice(0, 10);
}

/** Weeks start on Sunday, as in the time sheet (weekStart in work-data.ts). */
function Calendar({
  value,
  quick,
  clearable,
  pick,
}: {
  value: string;
  quick?: keyof typeof QUICK;
  clearable: boolean;
  pick: (day: string) => void;
}) {
  // Only ever drawn after a click, so the server's clock doesn't come into it.
  const [today] = useState(() => dayKey(new Date()));
  const [cursor, setCursor] = useState(value || today);
  const grid = useRef<HTMLDivElement>(null);
  const keyed = useRef(true);
  useEffect(() => {
    if (keyed.current) grid.current?.querySelector<HTMLElement>('[tabindex="0"]')?.focus({ preventScroll: true });
    keyed.current = false;
  }, [cursor]);

  const first = `${cursor.slice(0, 8)}01`;
  const start = addDays(first, -weekday(first));
  const move = (n: number) => setCursor(addMonths(cursor, n));
  return (
    <>
      <div className="fld-month">
        <button type="button" aria-label="Previous month" onClick={() => move(-1)}>
          <svg viewBox="0 0 12 12" aria-hidden="true">
            <path d="M8 2 4 6l4 4" />
          </svg>
        </button>
        <strong aria-live="polite">{monthName(cursor)}</strong>
        <button type="button" aria-label="Next month" onClick={() => move(1)}>
          <svg viewBox="0 0 12 12" aria-hidden="true">
            <path d="m4 2 4 4-4 4" />
          </svg>
        </button>
      </div>
      <div className="fld-week" aria-hidden="true">
        {WEEK.map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>
      <div
        ref={grid}
        className="fld-days num"
        role="group"
        aria-label={monthName(cursor)}
        onKeyDown={(e) => {
          const to = {
            ArrowLeft: () => addDays(cursor, -1),
            ArrowRight: () => addDays(cursor, 1),
            ArrowUp: () => addDays(cursor, -7),
            ArrowDown: () => addDays(cursor, 7),
            Home: () => addDays(cursor, -weekday(cursor)),
            End: () => addDays(cursor, 6 - weekday(cursor)),
            PageUp: () => addMonths(cursor, -1),
            PageDown: () => addMonths(cursor, 1),
          }[e.key];
          if (!to) return;
          e.preventDefault();
          keyed.current = true;
          setCursor(to());
        }}
      >
        {Array.from({ length: 42 }, (_, i) => addDays(start, i)).map((day) => (
          <button
            key={day}
            type="button"
            tabIndex={day === cursor ? 0 : -1}
            aria-label={longDay(day)}
            aria-pressed={day === value}
            aria-current={day === today ? "date" : undefined}
            data-out={day.slice(0, 7) !== cursor.slice(0, 7) || undefined}
            onClick={() => pick(day)}
          >
            {Number(day.slice(8))}
          </button>
        ))}
      </div>
      {(quick || clearable) && (
        <div className="fld-quick">
          {quick &&
            QUICK[quick].map(([label, n]) => (
              <button key={label} type="button" onClick={() => pick(addDays(today, n))}>
                {label}
              </button>
            ))}
          {clearable && value && (
            <button type="button" data-clear="" onClick={() => pick("")}>
              Clear
            </button>
          )}
        </div>
      )}
    </>
  );
}

export function DateField({
  className = "adm-select",
  placeholder = "Pick a date",
  required,
  quick,
  ...rest
}: Shared & {
  placeholder?: string;
  /** Can be changed but not emptied. */
  required?: boolean;
  /** Shortcuts under the calendar: for deadlines, or for days already worked. */
  quick?: keyof typeof QUICK;
}) {
  const [value, set] = useValue(rest);
  const { id, field, open, hide, props } = usePop<HTMLButtonElement>({ height: 350, width: 296 });
  return (
    <>
      <button
        ref={field}
        type="button"
        className={`fld ${className}`}
        disabled={rest.disabled}
        title={rest.title}
        aria-label={rest["aria-label"]}
        aria-haspopup="dialog"
        aria-expanded={open}
        popoverTarget={id}
      >
        {/* The year shows when it isn't this one. */}
        <span className="fld-value num" data-empty={!value || undefined}>
          {value ? dayLabel(value, dayKey(new Date())) : placeholder}
        </span>
        <svg className="fld-icon fld-icon-day" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M2.500 3.500h11v10h-11zM2.500 6.500h11M5.500 2v3M10.500 2v3" />
        </svg>
      </button>
      {rest.name && <input type="hidden" name={rest.name} value={value} />}
      <div {...props} popover="auto" role="dialog" aria-label="Choose a date" className="fld-pop fld-cal">
        {open && (
          <Calendar
            value={value}
            quick={quick}
            clearable={!required}
            pick={(day) => {
              hide();
              if (day !== value) set(day, field.current?.form);
            }}
          />
        )}
      </div>
    </>
  );
}

// ── time ─────────────────────────────────────────────────────────────────────

const HALF_HOURS = Array.from({ length: 48 }, (_, i) => `${String(i >> 1).padStart(2, "0")}:${i % 2 ? "30" : "00"}`);

/** Type "9", "930" or "9:30", pick from the list, or step 5 minutes with the arrows. */
export function TimeField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const [typing, setTyping] = useState<string | null>(null);
  const { field, pop, open, show, hide, props } = usePop<HTMLInputElement>({ height: 240 });
  const near = HALF_HOURS.findLastIndex((t) => t <= value);
  useEffect(() => {
    if (open) pop.current?.children[near]?.scrollIntoView({ block: "center" });
  }, [open, near, pop]);

  const commit = () => {
    const time = typing === null ? null : parseClock(typing);
    if (time && time !== value) onChange(time);
    setTyping(null);
  };
  const step = (n: number) => {
    const [h, m] = (parseClock(typing ?? value) ?? value).split(":").map(Number);
    const at = (h * 60 + m + n + 1440) % 1440;
    setTyping(null);
    onChange(`${String(Math.floor(at / 60)).padStart(2, "0")}:${String(at % 60).padStart(2, "0")}`);
  };
  return (
    <>
      <input
        ref={field}
        className="adm-input num"
        inputMode="numeric"
        autoComplete="off"
        required
        value={typing ?? value}
        onChange={(e) => setTyping(e.target.value)}
        onFocus={(e) => {
          e.target.select();
          show();
        }}
        onBlur={() => {
          hide();
          commit();
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowUp" || e.key === "ArrowDown") {
            e.preventDefault();
            step(e.key === "ArrowUp" ? 5 : -5);
          } else if (e.key === "Enter") commit();
          else if (e.key === "Escape" && open) {
            // Only the list closes, not the pop-up it is in.
            e.preventDefault();
            hide();
          }
        }}
      />
      {/* A shortcut for the mouse: the keyboard has the field itself. */}
      <div {...props} popover="manual" className="fld-pop fld-list num" aria-hidden="true">
        {HALF_HOURS.map((t) => (
          <div
            key={t}
            data-active={t === value || undefined}
            // Keeps the focus, and with it the list, in the field.
            onPointerDown={(e) => e.preventDefault()}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              setTyping(null);
              onChange(t);
              hide();
            }}
          >
            <span>{t}</span>
          </div>
        ))}
      </div>
    </>
  );
}
