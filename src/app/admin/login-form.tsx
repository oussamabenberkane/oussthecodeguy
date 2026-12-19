"use client";

// Password gate for /admin. A wrong password just shows the reason inline.

import { useState } from "react";

export default function LoginForm() {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (res.status === 204) {
        window.location.reload();
        return;
      }
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      setError(data?.error ?? "Sign-in failed. Try again.");
      setBusy(false);
      setPassword("");
    } catch {
      setError("Can't reach the server. Check your connection and try again.");
      setBusy(false);
    }
  };

  return (
    <main className="adm-center">
      <form className="adm-card" onSubmit={submit}>
        <span className="adm-mark" dir="ltr">
          Ouss<span>.</span>
        </span>
        <h1>Sign in</h1>
        <p>See who visited the portfolio and edit its content.</p>

        <label className="adm-field" htmlFor="admin-password">
          Password
          <input
            id="admin-password"
            className="adm-input"
            type="password"
            autoComplete="current-password"
            autoFocus
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={busy}
            aria-describedby={error ? "admin-error" : undefined}
            aria-invalid={error ? true : undefined}
          />
        </label>

        {error && (
          <div className="adm-error" id="admin-error" role="alert">
            {error}
          </div>
        )}

        <button type="submit" className="adm-btn" data-primary="" disabled={busy || !password}>
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </main>
  );
}
