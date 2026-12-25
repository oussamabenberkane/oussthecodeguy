// The look of the projects pages, in one of two styles: Sand (sand.css) or Noir
// (noir.css). Everything is scoped to the screen and to this wrapper, plus the
// music panel and the sidebar's timer while the wrapper is on the page. The rest of
// the sidebar, the rest of the admin and the printed time sheet stay as they are.

import localFont from "next/font/local";
import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { asStyle, STYLE_COOKIE } from "./styles";
import { StyledHall } from "./switch";
import "./theme.css";
import "./sand.css";
import "./noir.css";
import "./warrior.css";
import "./phone.css";

// Kept here instead of next/font/google: Google serves both weights of Grenze as one
// file, and Turbopack then fails to resolve it.
const blade = localFont({
  src: [
    { path: "./fonts/grenze-600.woff2", weight: "600", style: "normal" },
    { path: "./fonts/grenze-800.woff2", weight: "800", style: "normal" },
  ],
  variable: "--hall-display",
});
// Sofia Sans Extra Condensed, chosen for its figures too: with tabular-nums they share one width and height.
const headline = localFont({
  src: [{ path: "./fonts/sofia-sans-extra-condensed-900.woff2", weight: "900", style: "normal" }],
  variable: "--hall-headline",
});

/** The music panel and the sidebar's timer sit outside the wrapper that carries the fonts. */
const PANEL_FONTS = `.mp,.wk-chip{--hall-display:${blade.style.fontFamily};--hall-headline:${headline.style.fontFamily}}`;

export async function Hall({ children }: { children: ReactNode }) {
  const saved = (await cookies()).get(STYLE_COOKIE)?.value;
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: PANEL_FONTS }} />
      <StyledHall saved={asStyle(saved)} fonts={`${blade.variable} ${headline.variable}`}>
        {children}
      </StyledHall>
    </>
  );
}
