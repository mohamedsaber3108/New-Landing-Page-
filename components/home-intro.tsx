"use client";

// Skip button and end of the 5-second home intro (LND-FE-04).
// The intro itself is CSS only (components/home-intro.css), started by
// lib/intro.ts before first paint. This button shows only while it plays.
// The <html data-intro> attribute is the one source of truth; React reads it
// with useSyncExternalStore (server and first hydration render: not playing).
import { useEffect, useSyncExternalStore } from "react";
import { INTRO_ATTR } from "@/lib/intro";

const LABEL = { en: "Skip intro", ar: "تخطي المقدمة" } as const;

function subscribe(onChange: () => void) {
  const mo = new MutationObserver(onChange);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: [INTRO_ATTR] });
  return () => mo.disconnect();
}
const playingNow = () => document.documentElement.getAttribute(INTRO_ATTR) === "play";
const playingOnServer = () => false;

function endIntro() {
  document.documentElement.setAttribute(INTRO_ATTR, "done");
}

function heroMs(): number {
  const raw = getComputedStyle(document.documentElement).getPropertyValue("--usam-motion-duration-hero").trim();
  const n = parseFloat(raw);
  if (!Number.isFinite(n)) return 5000;
  return raw.endsWith("ms") ? n : n * 1000;
}

export function HomeIntroSkip({ locale }: { locale: "en" | "ar" }) {
  const playing = useSyncExternalStore(subscribe, playingNow, playingOnServer);
  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(endIntro, heroMs() + 100);
    // Esc ends it. The Skip button is the first thing in the page (judges,
    // PR #30), so the first Tab lands on it; any focus move outside it ends the
    // intro, so keyboard users never land on a control still fading in.
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") endIntro();
    };
    const onFocus = (e: FocusEvent) => {
      if (!(e.target as Element | null)?.closest?.(".intro-skip")) endIntro();
    };
    document.addEventListener("focusin", onFocus);
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("focusin", onFocus);
    };
  }, [playing]);
  if (!playing) return null;
  return (
    <button type="button" className="intro-skip" onClick={endIntro} aria-keyshortcuts="Escape" lang={locale}>
      {LABEL[locale]}
      {/* Visible hint that Esc also skips; the accessible name stays the label. */}
      <kbd className="intro-skip-key" aria-hidden="true">Esc</kbd>
    </button>
  );
}
