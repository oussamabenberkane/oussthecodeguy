// One card video at a time. It belongs to the card last pointed at or focused,
// and on screens without hover to the card nearest the middle. It keeps the turn
// until another card takes it.

type Card = { el: Element; set: (mine: boolean) => void };

const cards = new Set<Card>();
let current: Element | null = null;
let frame = 0;

function claim(el: Element) {
  current = el;
  cards.forEach((card) => card.set(card.el === el));
}

function pickCentered() {
  frame = 0;
  if (!window.matchMedia("(hover: none)").matches) return;
  // An open chat covers the page, so only its own clips count.
  const inChat = [...cards].filter(({ el }) => el.closest(".p2-chat"));
  const side = document.documentElement.dir === "rtl" ? -1 : 1;
  let best: Element | null = null;
  let distance = Infinity;
  for (const { el } of inChat.length ? inChat : cards) {
    const r = el.getBoundingClientRect();
    if (r.bottom <= 0 || r.top >= window.innerHeight) continue;
    // Two cards side by side: aim higher on the first and lower on the second,
    // so scrolling down plays them in reading order.
    const column = side * ((r.left + r.width / 2) / window.innerWidth - 0.5);
    const d = Math.abs(r.top + r.height * (0.5 + column / 2) - window.innerHeight / 2);
    if (d < distance) {
      distance = d;
      best = el;
    }
  }
  if (best && best !== current) claim(best);
}

const onScroll = () => {
  frame ||= requestAnimationFrame(pickCentered);
};

export function joinHoverPlay(el: Element, set: Card["set"]) {
  const card = { el, set };
  const onPointer = (e: Event) => {
    if ((e as PointerEvent).pointerType !== "touch") claim(el);
  };
  const onFocus = () => claim(el);

  if (!cards.size) {
    window.addEventListener("scroll", onScroll, { passive: true, capture: true });
    window.addEventListener("resize", onScroll);
  }
  cards.add(card);
  el.addEventListener("pointerenter", onPointer);
  el.addEventListener("focusin", onFocus);
  set(current === el);
  onScroll();

  return () => {
    cards.delete(card);
    el.removeEventListener("pointerenter", onPointer);
    el.removeEventListener("focusin", onFocus);
    if (cards.size) return;
    window.removeEventListener("scroll", onScroll, { capture: true });
    window.removeEventListener("resize", onScroll);
    cancelAnimationFrame(frame);
    frame = 0;
  };
}
