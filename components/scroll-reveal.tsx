"use client";

// Sections rise and fade in as they scroll into view (matrix LND-FE-03,
// order 018 motion). Timing comes from the shared kit tokens
// (app/motion-tokens.css). Rules:
// - Without JS, or with reduced motion, nothing is hidden or moved.
// - Sections already on screen at load are shown at once (no flash).
// - The hero (first section) never animates; print shows everything.
import { useEffect } from "react";

export const REVEAL_SELECTOR = "#main-content section";

export function ScrollReveal({ routeKey }: { routeKey: string }) {
  useEffect(() => {
    if (typeof window === "undefined" || !("IntersectionObserver" in window)) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const sections = [...document.querySelectorAll<HTMLElement>(REVEAL_SELECTOR)].slice(1);
    const pending = sections.filter((el) => el.getBoundingClientRect().top > window.innerHeight);
    if (!pending.length) return;
    for (const el of pending) el.dataset.reveal = "hidden";
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          (e.target as HTMLElement).dataset.reveal = "shown";
          io.unobserve(e.target);
        }
      },
      { rootMargin: "0px 0px -10% 0px" },
    );
    for (const el of pending) io.observe(el);
    return () => {
      io.disconnect();
      for (const el of pending) delete el.dataset.reveal;
    };
  }, [routeKey]);
  return null;
}
