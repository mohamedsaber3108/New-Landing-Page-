"use client";

// Two small demos and the phone tabs of the home page (upgrade phase 3). They
// use fixed text only: no sound recording, no sample members or posts.
import { useState, type KeyboardEvent, type ReactNode } from "react";
import { Languages, Users } from "lucide-react";
import { homeCopy } from "@/lib/copy/home";
import { products, type ProductId } from "@/data/products";

type Locale = "en" | "ar";

export function LanguagesDemo({ locale }: { locale: Locale }) {
  const t = homeCopy[locale].languages;
  const [pick, setPick] = useState<number | null>(null);
  return (
    <div className="demo languages-demo">
      <div className="demo-toolbar"><Languages size={18} /><span>{t.toolbar}</span><span className="demo-badge">{t.badge}</span></div>
      <div className="demo-content">
        <span className="eyebrow">{t.eyebrow}</span>
        <h3>{t.question}</h3>
        <p>{t.situation}</p>
        <p className="demo-question">{t.prompt}</p>
        <div className="answer-options">
          {t.replies.map((r, i) => <button key={r.text} type="button" aria-pressed={pick === i} onClick={() => setPick(i)}><span lang="en">{r.text}</span></button>)}
        </div>
        <div className="demo-feedback" role="status">{pick === null ? t.hint : t.replies[pick].why}</div>
      </div>
    </div>
  );
}

export function CommunitiesDemo({ locale }: { locale: Locale }) {
  const t = homeCopy[locale].communities;
  const [pick, setPick] = useState<number | null>(null);
  const room = pick === null ? null : t.rooms[pick];
  return (
    <div className="demo communities-demo">
      <div className="demo-toolbar"><Users size={18} /><span>{t.toolbar}</span><span className="demo-badge">{t.badge}</span></div>
      <div className="demo-content">
        <span className="eyebrow">{t.eyebrow}</span>
        <h3>{t.question}</h3>
        <p className="demo-question">{t.prompt}</p>
        <div className="answer-options">
          {t.rooms.map((r, i) => <button key={r.room} type="button" aria-pressed={pick === i} onClick={() => setPick(i)}>{r.stage}</button>)}
        </div>
        <div className="demo-feedback" role="status">{room ? <>{t.result} <b><bdi>{room.room}</bdi></b>. {room.who}</> : t.hint}</div>
      </div>
    </div>
  );
}

/**
 * Six chapters. On a phone the tabs show one at a time (CSS, app/research-landing.css);
 * on a wider screen the tabs are hidden and every chapter shows. All six are always in
 * the HTML, and without JavaScript a phone shows them all.
 */
export function ProductChapters({ locale, children }: { locale: Locale; children: ReactNode }) {
  const t = homeCopy[locale];
  const [active, setActive] = useState<ProductId>(products[0].id);
  function onKey(e: KeyboardEvent<HTMLDivElement>) {
    const i = products.findIndex((p) => p.id === active);
    const forward = locale === "ar" ? "ArrowLeft" : "ArrowRight";
    const back = locale === "ar" ? "ArrowRight" : "ArrowLeft";
    const to = e.key === forward ? i + 1 : e.key === back ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? products.length - 1 : null;
    if (to === null) return;
    e.preventDefault();
    const next = products[(to + products.length) % products.length].id;
    setActive(next);
    document.getElementById(`tab-${next}`)?.focus();
  }
  return (
    <div className="product-chapters" id="products" data-active={active}>
      <div className="product-tabs section-shell" role="tablist" aria-label={t.products.tabs} onKeyDown={onKey}>
        {products.map((p) => (
          <button key={p.id} id={`tab-${p.id}`} type="button" role="tab" aria-selected={active === p.id} aria-controls={`platform-${p.id}`} tabIndex={active === p.id ? 0 : -1} onClick={() => setActive(p.id)}>
            {t.names[p.id]}
          </button>
        ))}
      </div>
      {children}
    </div>
  );
}
