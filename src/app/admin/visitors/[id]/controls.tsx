"use client";

import { useState } from "react";
import { send } from "../../client";

/** For privacy requests. The first click asks, the second deletes. */
export function DeleteVisitor({ id }: { id: string }) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!asking) {
    return (
      <button type="button" className="adm-btn" data-stay="" onClick={() => setAsking(true)}>
        Delete this visitor&apos;s data
      </button>
    );
  }
  return (
    <div role="group" aria-label="Confirm deletion" data-stay="">
      <p className="adm-lede">
        Deletes their visits, questions, messages and alerts. This can&apos;t be undone.
      </p>
      <span className="adm-confirm adm-gap">
        <button
          type="button"
          className="adm-btn"
          data-danger=""
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setError(null);
            const res = await send(`/api/admin/visitors?id=${id}`, "DELETE");
            if (res.ok) return window.location.assign("/admin/analytics");
            setBusy(false);
            setError(res.error);
          }}
        >
          {busy ? "Deleting…" : "Delete everything"}
        </button>
        <button type="button" className="adm-btn" data-quiet="" disabled={busy} onClick={() => setAsking(false)}>
          Keep
        </button>
      </span>
      {error && (
        <p className="adm-msg" role="alert" data-bad="">
          {error}
        </p>
      )}
    </div>
  );
}
