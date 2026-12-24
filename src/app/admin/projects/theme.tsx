// The look of the projects pages, in one of two styles: Sand (sand.css) or Noir
// (noir.css). Everything is scoped to the screen and to this wrapper, plus the
// music panel and the sidebar's timer while the wrapper is on the page. The rest of
// the sidebar, the rest of the admin and the printed time sheet stay as they are.

import { Grenze, Sofia_Sans_Extra_Condensed } from "next/font/google";
import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { asStyle, STYLE_COOKIE } from "./styles";
import { StyledHall } from "./switch";
import "./theme.css";
import "./sand.css";
import "./noir.css";

const blade = Grenze({ subsets: ["latin", "latin-ext"], weight: ["600", "800"], variable: "--hall-display" });
// Chosen for its figures too: with tabular-nums they share one width and height.
const headline = Sofia_Sans_Extra_Condensed({
  subsets: ["latin", "latin-ext"],
  weight: ["900"],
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
