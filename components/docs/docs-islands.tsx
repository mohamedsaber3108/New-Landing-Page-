"use client";

// Small interactive parts of a Docs page. Everything else is server-rendered.

import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { ThumbsDown, ThumbsUp } from "lucide-react";
import { persistPreferences } from "@/lib/locale";

/** Tabs (WAI-ARIA tabs pattern: arrow keys move, Home and End jump). */
export function DocsTabs({ labels, panels }: { labels: string[]; panels: ReactNode[] }) {
  const [active, setActive] = useState(0);
  const id = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const onKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    const rtl = (e.currentTarget.closest("[dir]") as HTMLElement | null)?.dir === "rtl";
    const fwd = rtl ? "ArrowLeft" : "ArrowRight";
    const back = rtl ? "ArrowRight" : "ArrowLeft";
    let next = active;
    if (e.key === fwd) next = (active + 1) % labels.length;
    else if (e.key === back) next = (active - 1 + labels.length) % labels.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = labels.length - 1;
    else return;
    e.preventDefault();
    setActive(next);
    refs.current[next]?.focus();
  };
  return (
    <div className="docs-tabs">
      <div role="tablist" className="docs-tablist">
        {labels.map((l, i) => (
          <button key={i} ref={(el) => { refs.current[i] = el; }} type="button" role="tab" id={`${id}-t${i}`} aria-controls={`${id}-p${i}`} aria-selected={active === i} tabIndex={active === i ? 0 : -1} onClick={() => setActive(i)} onKeyDown={onKey}>
            {l}
          </button>
        ))}
      </div>
      {panels.map((p, i) => (
        <div key={i} role="tabpanel" id={`${id}-p${i}`} aria-labelledby={`${id}-t${i}`} hidden={active !== i} className="docs-tabpanel">
          {p}
        </div>
      ))}
    </div>
  );
}

/** Video: muted, looping, inline, poster first; the file loads only within 800px of the viewport, then fades in over 1s. */
export function DocsVideo({ src, poster, caption }: { src: string; poster: string; caption: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [load, setLoad] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") { setLoad(true); return; }
    const io = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { setLoad(true); io.disconnect(); } }, { rootMargin: "800px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const reduced = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  return (
    <figure className="docs-media">
      <video ref={ref} className={ready ? "docs-video is-ready" : "docs-video"} poster={poster} muted loop playsInline autoPlay={!reduced} disablePictureInPicture preload="none" src={load ? src : undefined} onCanPlay={() => setReady(true)} aria-label={caption || undefined} />
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}

/** "Was this helpful?" Sends only the page id, +1 or -1 and the language to /api/v1/feedback (no personal data). */
export function DocsHelpful({ labels, contentId, locale }: { labels: { helpful: string; yes: string; no: string; thanks: string }; contentId: string; locale: "en" | "ar" }) {
  const send = (rating: 1 | -1) => {
    setDone(true);
    void fetch("/api/v1/feedback", { method: "POST", credentials: "omit", headers: { "content-type": "application/json" }, body: JSON.stringify({ contentId, rating, locale }) }).catch(() => {});
  };
  const [done, setDone] = useState(false);
  return (
    <div className="docs-helpful" role="group" aria-label={labels.helpful}>
      <span>{labels.helpful}</span>
      {done ? (
        <span aria-live="polite">{labels.thanks}</span>
      ) : (
        <>
          <button type="button" className="docs-pill" onClick={() => send(1)}><ThumbsUp size={14} aria-hidden="true" />{labels.yes}</button>
          <button type="button" className="docs-pill" onClick={() => send(-1)}><ThumbsDown size={14} aria-hidden="true" />{labels.no}</button>
        </>
      )}
    </div>
  );
}

/** Language switch: saves the choice like the main site, then reloads the same page in the other language. */
export function DocsLanguage({ current, label, title }: { current: "en" | "ar"; label: string; title: string }) {
  const other = current === "ar" ? "en" : "ar";
  return (
    <button
      type="button"
      className="docs-lang"
      lang={other}
      aria-label={title}
      onClick={() => {
        let theme: "light" | "dark" = "light";
        try { theme = localStorage.getItem("usam-theme") === "dark" ? "dark" : "light"; } catch { /* storage off */ }
        persistPreferences({ ready: true, userChose: true, localeChosen: true, locale: other, theme });
        window.location.reload();
      }}
    >
      {label}
    </button>
  );
}

/** Copy button on a code block. */
export function DocsCodeCopy({ code, label }: { code: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" className="docs-code-copy" aria-label={label} onClick={() => { void navigator.clipboard?.writeText(code).then(() => { setDone(true); window.setTimeout(() => setDone(false), 1500); }); }}>
      {done ? "✓" : label}
    </button>
  );
}
