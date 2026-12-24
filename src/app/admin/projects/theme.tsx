// The look of the projects pages: black stone, rusted iron and burning sand.
// Everything in theme.css is scoped to this wrapper and to the screen, so the
// sidebar, the rest of the admin and the printed time sheet stay as they are.

import { Grenze } from "next/font/google";
import type { ReactNode } from "react";
import "./theme.css";

const blade = Grenze({ subsets: ["latin", "latin-ext"], weight: ["600", "800"], variable: "--hall-display" });

export function Hall({ children }: { children: ReactNode }) {
  return <div className={`wk-hall ${blade.variable}`}>{children}</div>;
}
