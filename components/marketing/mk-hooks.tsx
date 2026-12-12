"use client";

// M0 helpers: reveal on scroll and the pointer glow card.

import { useEffect, useRef, type ElementType, type PointerEvent, type ReactNode } from "react";

/** Adds .is-in once the element comes within 250px of the viewport (fade + 12px rise, once). */
export function useReveal<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    document.documentElement.classList.add("mk-js");
    if (typeof IntersectionObserver === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.classList.add("is-in");
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          el.classList.add("is-in");
          io.disconnect();
        }
      },
      { rootMargin: "250px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return ref;
}

export function Reveal({ as: Tag = "div", className = "", children, ...rest }: { as?: ElementType; className?: string; children: ReactNode; [k: string]: unknown }) {
  const ref = useReveal<HTMLElement>();
  return (
    <Tag ref={ref} className={`mk-reveal ${className}`.trim()} {...rest}>
      {children}
    </Tag>
  );
}

/** Card whose border glow follows the pointer through --mask-x / --mask-y. */
export function GlowCard({ as: Tag = "div", className = "", children, ...rest }: { as?: ElementType; className?: string; children: ReactNode; [k: string]: unknown }) {
  const onMove = (e: PointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--mask-x", `${e.clientX - r.left}px`);
    e.currentTarget.style.setProperty("--mask-y", `${e.clientY - r.top}px`);
  };
  return (
    <Tag className={`mk-card mk-glow ${className}`.trim()} onPointerMove={onMove} {...rest}>
      {children}
    </Tag>
  );
}
