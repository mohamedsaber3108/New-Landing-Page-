"use client";

// Sections rise and fade in as they scroll into view (matrix LND-FE-03,
// order 018 motion). Timing comes from the shared kit tokens
// (app/motion-tokens.css). Rules:
// - Without JS, or with reduced motion, nothing is hidden or moved.
// - Sections already on screen at load are shown at once (no flash).
// - The hero (first section) never animates; print shows everything.
// - A section shows as soon as any pixel is on screen, when focus moves
//   into it (keyboard), and it is never hidden when it holds the #hash target.
import { useEffect } from "react";

export const REVEAL_SELECTOR = "#main-content section";

export function ScrollReveal({ routeKey }: { routeKey: string }) {
  useEffect(() => {
    if (typeof window === "undefined" || !("IntersectionObserver" in window)) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Outermost sections only: a hidden parent would keep a shown child invisible.
    const sections = [...document.querySelectorAll<HTMLElement>(REVEAL_SELECTOR)]
      .filter((el) => !el.parentElement?.closest(REVEAL_SELECTOR))
      .slice(1);
    const hashTarget = hashElement();
    const pending = sections.filter(
      (el) => el.getBoundingClientRect().top > window.innerHeight && !(hashTarget && el.contains(hashTarget)),
    );
    if (!pending.length) return;
    for (const el of pending) el.dataset.reveal = "hidden";
    const show = (el: Element) => {
      (el as HTMLElement).dataset.reveal = "shown";
      io.unobserve(el);
    };
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) show(e.target);
        }
      },
      { threshold: 0 },
    );
    for (const el of pending) io.observe(el);
    const onFocus = (event: FocusEvent) => {
      const section = (event.target as Element | null)?.closest?.("[data-reveal=hidden]");
      if (section) show(section);
    };
    const onHash = () => {
      const target = hashElement();
      const section = target?.closest("[data-reveal=hidden]");
      if (section) show(section);
    };
    document.addEventListener("focusin", onFocus);
    window.addEventListener("hashchange", onHash);
    return () => {
      document.removeEventListener("focusin", onFocus);
      window.removeEventListener("hashchange", onHash);
      io.disconnect();
      for (const el of pending) delete el.dataset.reveal;
    };
  }, [routeKey]);
  return null;
}

function hashElement(): Element | null {
  let id = window.location.hash.slice(1);
  try {
    id = decodeURIComponent(id);
  } catch {
    // keep the raw id
  }
  return id ? document.getElementById(id) : null;
}
