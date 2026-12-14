"use client";

// M1 product mock: real React and SVG (no images). Small looping details:
// a typing cursor, a status dot that pulses from scale .375 to 1 while fading,
// and a dot that moves along an SVG path. Motion stops under reduced motion
// (MotionConfig reducedMotion="user" in the shell, plus the checks below).

import { useEffect, useState } from "react";
import { m, LazyMotion, domAnimation, useReducedMotion } from "motion/react";
import { BookOpen, BriefcaseBusiness, Blocks, Baby } from "lucide-react";
import type { MkLabels } from "@/lib/marketing/copy";

const ICONS = [BookOpen, BriefcaseBusiness, Blocks, Baby];

// Only the four labels it shows reach the browser.
export function ProductMock({ t, products }: { t: Pick<MkLabels, "mockTitle" | "mockTyped" | "mockStatus" | "mockResult">; products: { name: string; task: string }[] }) {
  const reduce = useReducedMotion();
  const [count, setTyped] = useState(0);
  const typed = reduce ? t.mockTyped.length : count;
  useEffect(() => {
    if (reduce) return;
    let i = 0;
    const id = window.setInterval(() => {
      i = i >= t.mockTyped.length + 18 ? 0 : i + 1; // type, hold, start again
      setTyped(Math.min(i, t.mockTyped.length));
    }, 70);
    return () => window.clearInterval(id);
  }, [reduce, t.mockTyped]);
  return (
    <LazyMotion features={domAnimation} strict>
      <div className="mk-mock" aria-hidden="true">
        <div className="mk-mock-bar"><i /><i /><i /></div>
        <div className="mk-mock-body">
          <div className="mk-mock-input">
            <span className="mk-mock-label">{t.mockTitle}</span>
            <p>{t.mockTyped.slice(0, typed)}<m.span className="mk-caret" animate={reduce ? undefined : { opacity: [1, 1, 0, 0] }} transition={{ duration: 1.1, repeat: Infinity, times: [0, .5, .5, 1] }} /></p>
          </div>
          <div className="mk-mock-status">
            <span className="mk-dot-wrap">
              <m.span className="mk-dot-pulse" animate={reduce ? undefined : { scale: [.375, 1], opacity: [.8, 0] }} transition={{ duration: 1.6, repeat: Infinity, ease: [.25, .46, .45, .94] }} />
              <span className="mk-dot" />
            </span>
            {t.mockStatus}
          </div>
          <svg className="mk-mock-path" viewBox="0 0 400 60" preserveAspectRatio="none">
            <path id="mk-route" d="M8 30 C 90 2, 150 58, 200 30 S 320 2, 392 30" fill="none" stroke="currentColor" strokeOpacity=".25" strokeWidth="1.5" strokeDasharray="4 5" />
            {!reduce && (
              <circle r="4" fill="var(--mk-accent)">
                <animateMotion dur="4s" repeatCount="indefinite" rotate="auto"><mpath href="#mk-route" /></animateMotion>
              </circle>
            )}
          </svg>
          <span className="mk-mock-label">{t.mockResult}</span>
          <ul className="mk-mock-list">
            {products.map((p, i) => {
              const I = ICONS[i] ?? BookOpen;
              return (
                <m.li key={p.name} initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .2 + i * .08, duration: .45, ease: [.19, 1, .22, 1] }} className={i === 0 ? "is-on" : undefined}>
                  <I size={16} aria-hidden="true" />
                  <span><b>{p.name}</b><small>{p.task}</small></span>
                </m.li>
              );
            })}
          </ul>
        </div>
      </div>
    </LazyMotion>
  );
}
