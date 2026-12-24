"use client";

// The sound at the end of a session: add the file, hear it, take it away.

import { useState } from "react";
import { send } from "../client";
import { useRefresh } from "../outreach/controls";
import { Problem } from "./controls";
import { CLIP_URL, forgetClip, playClip } from "./sounds";

export function ClipForm({ file }: { file: string | null }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { refresh } = useRefresh();

  const done = (problem: string | null) => {
    setBusy(false);
    setError(problem);
    if (problem) return;
    forgetClip();
    refresh();
  };
  const upload = async (chosen: File) => {
    setBusy(true);
    try {
      const res = await fetch(`${CLIP_URL}?name=${encodeURIComponent(chosen.name)}`, { method: "PUT", body: chosen });
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      done(res.ok ? null : (data?.error ?? "The file wasn’t saved. Try again."));
    } catch {
      done("Couldn’t reach the server. Check your connection.");
    }
  };

  return (
    <>
      <p className="adm-lede">
        {file
          ? `${file} plays when you stop a session or a focus round ends.`
          : "A chime plays for now. Add “Oh shit, here we go again” as an MP3, WAV, OGG or M4A of up to 2 MB. Only you can open it."}
      </p>
      <div className="wk-clip">
        <label className="adm-btn" aria-disabled={busy || undefined}>
          {busy ? "Saving…" : file ? "Replace file" : "Choose file"}
          <input
            type="file"
            accept="audio/*,.mp3,.wav,.ogg,.m4a,.webm"
            disabled={busy}
            onChange={(e) => {
              const chosen = e.target.files?.[0];
              e.target.value = "";
              if (chosen) void upload(chosen);
            }}
          />
        </label>
        <button type="button" className="adm-btn" onClick={() => void playClip().catch(() => {})}>
          {file ? "Play it" : "Play the chime"}
        </button>
        {file && (
          <button
            type="button"
            className="adm-btn"
            data-quiet=""
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              const res = await send(CLIP_URL, "DELETE");
              done(res.ok ? null : res.error);
            }}
          >
            Remove
          </button>
        )}
      </div>
      <Problem>{error}</Problem>
    </>
  );
}
