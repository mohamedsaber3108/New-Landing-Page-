"use client";

// LM-FE-22: sets html[data-scrolled] for the blurred header and feeds the
// package-card glow. No markup is rendered, so server HTML does not change.
import { useEffect } from "react";
import { GLOW_SELECTOR, glowAllowed, isScrolled, setGlowVars, type GlowTarget } from "@/lib/motion-effects";

export function MotionEffects() {
  useEffect(() => {
    const root = document.documentElement;
    const onScroll = () => {
      const next = isScrolled(window.scrollY) ? "true" : "false";
      if (root.dataset.scrolled !== next) root.dataset.scrolled = next;
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    let onMove: ((event: PointerEvent) => void) | null = null;
    if (typeof window.matchMedia === "function" && glowAllowed((q) => window.matchMedia(q))) {
      onMove = (event) => {
        const card = (event.target as Element | null)?.closest?.(GLOW_SELECTOR);
        if (card) setGlowVars(card as unknown as GlowTarget, event.clientX, event.clientY);
      };
      document.addEventListener("pointermove", onMove, { passive: true });
    }
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (onMove) document.removeEventListener("pointermove", onMove);
      delete root.dataset.scrolled;
    };
  }, []);
  return null;
}
