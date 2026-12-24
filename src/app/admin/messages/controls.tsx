"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { send } from "../client";

export function DoneButton({ id, done }: { id: string; done: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [, start] = useTransition();
  return (
    <>
      <button
        type="button"
        className="adm-btn"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError(null);
          const res = await send("/api/admin/messages", "PATCH", { id, done: !done });
          setBusy(false);
          if (res.ok) start(() => router.refresh());
          else setError(res.error);
        }}
      >
        {done ? "Reopen" : "Mark as done"}
      </button>
      {error && (
        <span className="adm-msg" role="alert" data-bad="">
          {error}
        </span>
      )}
    </>
  );
}
