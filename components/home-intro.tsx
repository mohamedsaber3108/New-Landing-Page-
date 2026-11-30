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
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") endIntro();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onKey);
    };
  }, [playing]);
  if (!playing) return null;
  return (
    <button type="button" className="intro-skip" onClick={endIntro}>
      {LABEL[locale]}
    </button>
  );
}
