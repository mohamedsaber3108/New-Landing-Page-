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
    let frame = 0;
    if (typeof window.matchMedia === "function" && glowAllowed((q) => window.matchMedia(q))) {
      // One update per frame: keep the last pointer event, read layout inside rAF.
      let last: PointerEvent | null = null;
      onMove = (event) => {
        last = event;
        if (frame) return;
        frame = window.requestAnimationFrame(() => {
          frame = 0;
          const e = last;
          const card = (e?.target as Element | null)?.closest?.(GLOW_SELECTOR);
          if (e && card) setGlowVars(card as unknown as GlowTarget, e.clientX, e.clientY);
        });
      };
      document.addEventListener("pointermove", onMove, { passive: true });
    }
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (onMove) document.removeEventListener("pointermove", onMove);
      if (frame) window.cancelAnimationFrame(frame);
      delete root.dataset.scrolled;
    };
  }, []);
  return null;
}
