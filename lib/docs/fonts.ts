// Arabic Docs pages: start the two Arabic text fonts early. Phones without an
// Arabic system font otherwise wait for the font file before Arabic text paints.
import { createElement, type ReactElement } from "react";
import type { DocsLocale } from "./types";

export const DOCS_AR_FONTS = ["/fonts/noto-sans-arabic-arabic-400-normal.woff2", "/fonts/noto-sans-arabic-arabic-700-normal.woff2"];

/** <link rel="preload"> elements; React places them in <head>. */
export function DocsFontPreloads({ locale }: { locale: DocsLocale }): ReactElement[] | null {
  if (locale !== "ar") return null;
  return DOCS_AR_FONTS.map((href) => createElement("link", { key: href, rel: "preload", href, as: "font", type: "font/woff2", crossOrigin: "anonymous" }));
}
