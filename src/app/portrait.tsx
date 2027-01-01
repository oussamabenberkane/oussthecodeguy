"use client";

import Image from "next/image";
import { type PointerEvent, useEffect, useRef, useState } from "react";
import ReelPopup, { openReel } from "@/components/home/reel-popup";
import { reelText } from "@/lib/reel";
import { createWarp, faceBounds } from "./portrait-warp";

const labels = {
  en: ["Enter code", "Incorrect code", "Try again later", "Close", "Unlock", "PIN", "Retry", "Later"],
  fr: ["Saisir le code", "Code incorrect", "Réessayez plus tard", "Fermer", "Déverrouiller", "PIN", "Erreur", "Plus tard"],
  ar: ["أدخل الرمز", "رمز غير صحيح", "حاول لاحقًا", "إغلاق", "فتح", "الرمز", "خطأ", "لاحقًا"],
};

// His outline in the photo, a little generous: a press inside it opens the reel.
const outline = [
  [1125, 50], [1240, 42], [1400, 75], [1460, 160], [1465, 250], [1435, 340], [1425, 440], [1462, 470], [1472, 560],
  [1540, 570], [1620, 650], [1672, 720], [1672, 941], [740, 941], [752, 820], [790, 700], [838, 625], [838, 478],
  [884, 449], [1100, 446], [1070, 330], [1030, 280], [1050, 190], [1065, 120],
].map(([x, y]) => `${((100 * x) / 1672).toFixed(2)}% ${((100 * y) / 941).toFixed(2)}%`).join(", ");
const HOLD = 500; // ms on the face, then let go: the PIN

export default function Portrait({ lang }: { lang: keyof typeof labels }) {
  const [prompt, wrong, retry, close, unlock, pin, invalid, later] = labels[lang];
  const pressed = useRef(0); // since when the face is held
  const unlocked = useRef(0);
  const room = useRef<HTMLDivElement>(null);
  const photo = useRef<HTMLImageElement>(null);
  const texture = useRef<HTMLImageElement | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const progress = useRef(0);
  const [phase, setPhase] = useState<"closed" | "opening" | "closing">("closed");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [digits, setDigits] = useState(0);

  function press(event: PointerEvent) {
    const face = canvas.current!.getBoundingClientRect();
    const on = event.clientX > face.left && event.clientX < face.right && event.clientY > face.top && event.clientY < face.bottom;
    pressed.current = on ? performance.now() : 0;
    if (!on || texture.current) return;
    texture.current = new window.Image();
    texture.current.src = "/hollow.webp";
  }

  function release() {
    const held = pressed.current && performance.now() - pressed.current > HOLD;
    pressed.current = 0;
    if (!held) return;
    unlocked.current = performance.now();
    setError("");
    setDigits(0);
    setPhase("opening");
    dialog.current?.showModal();
    // Mobile browsers require focus inside the user gesture.
    input.current?.focus({ preventScroll: true });
  }

  function dismiss() {
    if (busy) return;
    input.current?.blur();
    setPhase("closing");
  }

  useEffect(() => {
    if (phase === "closed") return;
    const surface = canvas.current!;
    const modal = dialog.current!;
    const image = photo.current!;
    const wall = texture.current!;
    const opening = phase === "opening";
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    // The dialog lives in the browser's top layer. Measure the actual crop
    // so the controls follow the face through mirroring and viewport changes.
    function align() {
      const rect = surface.getBoundingClientRect();
      modal.style.setProperty("--x", `${rect.left + rect.width / 2}px`);
      modal.style.setProperty("--y", `${rect.top + rect.height / 2}px`);
      modal.style.setProperty("--size", `${rect.width}px`);
    }
    align();
    const resize = new ResizeObserver(align);
    resize.observe(surface);
    window.addEventListener("scroll", align);
    window.addEventListener("resize", align);
    const freeze = (event: WheelEvent) => event.preventDefault();
    modal.addEventListener("wheel", freeze, { passive: false });

    let draw: ReturnType<typeof createWarp> | undefined;
    function prepare() {
      if (!image.naturalWidth || !surface.getContext("2d")) return;
      draw = createWarp(surface, image, wall);
      draw(progress.current);
    }
    prepare();
    image.addEventListener("load", prepare);
    wall.addEventListener("load", prepare);

    let frame = 0;
    const start = performance.now();
    const from = progress.current;
    function animate(now: number) {
      const delta = reduce.matches ? 1 : Math.max(0, now - start) / (opening ? 1220 : 850);
      const t = opening ? Math.min(1, from + delta) : Math.max(0, from - delta);
      progress.current = t;
      draw?.(t);
      modal.style.setProperty("--reveal", String(Math.max(0, Math.min(1, (t - .58) / .26))));
      if (opening ? t < 1 : t > 0) {
        frame = requestAnimationFrame(animate);
      } else if (!opening) {
        modal.close();
        setPhase("closed");
      }
    }
    frame = requestAnimationFrame(animate);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      window.removeEventListener("scroll", align);
      window.removeEventListener("resize", align);
      modal.removeEventListener("wheel", freeze);
      image.removeEventListener("load", prepare);
      wall.removeEventListener("load", prepare);
    };
  }, [phase]);

  async function login() {
    if (busy || phase === "closing" || !input.current) return;
    setBusy(true);
    try {
      const response = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: input.current.value }),
      });
      if (response.status === 204) {
        window.location.assign("/admin");
        return;
      }
      setError(response.status === 401 ? wrong : retry);
    } catch {
      setError(retry);
    }
    setBusy(false);
    input.current?.focus({ preventScroll: true });
    input.current?.select();
  }

  return (
    <>
      <div className="hero-photo">
        <div className="photo-frame">
          <div className="photo-plane">
            <div className="photo-room" ref={room}>
              <Image src="/hero/room.webp" fill sizes="100vw" preload draggable={false} alt="" />
            </div>
            <div className="photo-person">
              <Image className="portrait" src="/hero/person.webp" fill sizes="100vw"
                ref={photo} preload draggable={false} alt="Oussama Benberkane" />
              <canvas ref={canvas} style={faceBounds} aria-hidden="true" />
              <button type="button" className="reel-trigger" style={{ clipPath: `polygon(${outline})` }}
                aria-label={reelText[lang].watch} aria-haspopup="dialog"
                onPointerDown={press} onPointerUp={release} onPointerCancel={() => { pressed.current = 0; }}
                onContextMenu={event => event.preventDefault()}
                onClick={() => {
                  // Letting go of the face counts as a click too.
                  if (performance.now() - unlocked.current > 600) openReel();
                }} />
            </div>
          </div>
        </div>
      </div>
      <ReelPopup lang={lang} closeLabel={close} photo={photo} room={room} />
      <dialog className="face-code" ref={dialog} aria-label={prompt}
        onCancel={event => { event.preventDefault(); dismiss(); }}
        onClick={event => { if (event.target === event.currentTarget) dismiss(); }}
        onClose={() => { if (input.current) input.current.value = ""; }}>
        <form onSubmit={event => { event.preventDefault(); void login(); }}>
          <label htmlFor="portrait-pin" data-error={!!error}>
            <span aria-live="polite">{error || prompt}</span>
            <span aria-hidden="true">{error ? (error === wrong ? invalid : later) : pin}</span>
          </label>
          <div className="pin-field" dir="ltr">
            <input id="portrait-pin" ref={input} type="password" inputMode="numeric"
              autoComplete="off" required pattern="[0-9]{5}" maxLength={5} enterKeyHint="go"
              aria-label={prompt} aria-invalid={!!error} readOnly={busy} onChange={event => {
                event.target.value = event.target.value.replace(/[^0-9]/g, "");
                setDigits(event.target.value.length);
                setError("");
              }} />
            <span aria-hidden="true">
              {[0, 1, 2, 3, 4].map(i => <i key={i} data-filled={i < digits} />)}
            </span>
          </div>
          <div className="pin-actions">
            <button type="button" aria-label={close} disabled={busy} onClick={dismiss}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M6 18 18 6" /></svg>
            </button>
            <button disabled={busy || digits < 5} aria-label={unlock}>
              {busy ? "…" : <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h17m-7-7 7 7-7 7" /></svg>}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
