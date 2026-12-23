import Image from "next/image";
import { useRef, useState } from "react";

const labels = {
  en: ["Enter code", "Incorrect code", "Try again later", "Close", "Unlock"],
  fr: ["Saisir le code", "Code incorrect", "Réessayez plus tard", "Fermer", "Déverrouiller"],
  ar: ["أدخل الرمز", "رمز غير صحيح", "حاول لاحقًا", "إغلاق", "فتح"],
};

export default function Portrait({ lang }: { lang: keyof typeof labels }) {
  const [prompt, wrong, retry, close, unlock] = labels[lang];
  const taps = useRef<number[]>([]);
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function tap() {
    const now = performance.now();
    taps.current = [...taps.current.filter(t => now - t < 1200), now];
    if (taps.current.length < 3) return;
    taps.current = [];
    setError("");
    setOpen(true);
    dialog.current?.showModal();
    input.current?.focus();
  }

  async function login() {
    if (busy || !input.current) return;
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
    input.current?.select();
  }

  return (
    <>
      <div className="hero-photo" data-open={open}>
        {["left", "right"].map(side => (
          <div key={side} className={`photo-half ${side}`}>
            <Image className="portrait" src="/ouss-office.png" fill sizes="100vw"
              preload={side === "left"} loading={side === "right" ? "eager" : undefined}
              draggable={false} alt={side === "left" ? "Oussama Benberkane" : ""} />
          </div>
        ))}
      </div>
      <button className="face-trigger" aria-label="Oussama Benberkane"
        aria-haspopup="dialog" onClick={tap} />
      <dialog className="face-code" ref={dialog} aria-label={prompt} onClose={() => {
        setOpen(false);
        if (input.current) input.current.value = "";
      }}>
        <form onSubmit={event => { event.preventDefault(); void login(); }}>
          <label htmlFor="portrait-pin" aria-live="polite">{error || prompt}</label>
          <button type="button" aria-label={close} onClick={() => dialog.current?.close()}>×</button>
          <input id="portrait-pin" ref={input} type="password" inputMode="numeric"
            dir="ltr" autoComplete="off" required pattern="[0-9]{5}" maxLength={5}
            readOnly={busy} placeholder="·····" onChange={event => {
              event.target.value = event.target.value.replace(/[^0-9]/g, "");
              setError("");
            }} />
          <button disabled={busy} aria-label={unlock}>{busy ? "…" : "↵"}</button>
        </form>
      </dialog>
    </>
  );
}
