"use client";

// "On this page": H2 and H3 of the article. A thin marker follows the heading
// nearest the top of the viewport (IntersectionObserver, no scroll listener).

import { useEffect, useRef, useState } from "react";
import type { TocItem } from "@/lib/docs/types";

export function DocsToc({ items, label }: { items: TocItem[]; label: string }) {
  const [active, setActive] = useState(items[0]?.id ?? "");
  // One marker slides to the active heading (transform only, so nothing shifts).
  const list = useRef<HTMLUListElement>(null);
  const [marker, setMarker] = useState<{ y: number; h: number } | null>(null);
  useEffect(() => {
    const li = list.current?.querySelector<HTMLElement>("a.is-active")?.parentElement;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (li) setMarker({ y: li.offsetTop, h: li.offsetHeight });
  }, [active, items]);
  useEffect(() => {
    if (!items.length || typeof IntersectionObserver === "undefined") return;
    const seen = new Map<string, boolean>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) seen.set(e.target.id, e.isIntersecting);
        const first = items.find((i) => seen.get(i.id));
        if (first) setActive(first.id);
      },
      // The band under the 64px top bar counts as "current".
      { rootMargin: "-64px 0px -60% 0px", threshold: 0 },
    );
    for (const i of items) {
      const el = document.getElementById(i.id);
      if (el) io.observe(el);
    }
    return () => io.disconnect();
  }, [items]);
  if (!items.length) return null;
  return (
    <nav className="docs-toc" aria-label={label}>
      <p className="docs-toc-title">{label}</p>
      <ul ref={list}>
        {marker && <li className="docs-toc-marker" aria-hidden="true" style={{ transform: `translateY(${marker.y}px)`, height: marker.h }} />}
        {items.map((i) => (
          <li key={i.id} className={i.level === 3 ? "is-sub" : undefined}>
            <a href={`#${i.id}`} aria-current={active === i.id ? "location" : undefined} className={active === i.id ? "is-active" : undefined}>
              {i.text}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
