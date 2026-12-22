"use client";

// Tells the server this browser belongs to the owner. Renders nothing.

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { getTrackIds } from "@/lib/track";

const DONE_KEY = "ouss-owner-marked";

export function OwnerMark() {
  const router = useRouter();
  useEffect(() => {
    void fetch("/api/admin/owner", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ vid: getTrackIds().vid }),
    })
      .then((res) => {
        // First time on this browser: reload the figures without its past visits.
        if (res.ok && !window.localStorage.getItem(DONE_KEY)) {
          window.localStorage.setItem(DONE_KEY, "1");
          router.refresh();
        }
      })
      .catch(() => {});
  }, [router]);
  return null;
}
