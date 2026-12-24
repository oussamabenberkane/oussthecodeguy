"use client";

// The time sheet's filter. A choice in a list applies at once; typed dates wait
// for Show, so a half-written year never reloads the page.

import type { ReactNode } from "react";

export function Filter({ children }: { children: ReactNode }) {
  return (
    <form
      className="wk-filter"
      method="get"
      onChange={(e) => {
        if (e.target instanceof HTMLSelectElement) e.currentTarget.requestSubmit();
      }}
    >
      {children}
    </form>
  );
}
