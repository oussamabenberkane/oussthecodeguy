"use client";

// The time sheet's filter. Whatever is picked applies at once, without a full
// reload, so the music carries on.

import { useRouter } from "next/navigation";
import { useTransition, type ReactNode } from "react";

export function Filter({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <form
      className="wk-filter"
      method="get"
      aria-busy={pending}
      onSubmit={(e) => {
        e.preventDefault();
        const fields = [...new FormData(e.currentTarget)].map(([key, value]) => [key, String(value)]);
        const query = new URLSearchParams(fields.filter(([, value]) => value));
        start(() => router.push(`?${query}`));
      }}
    >
      {children}
    </form>
  );
}
