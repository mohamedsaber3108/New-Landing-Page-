"use client";

// Interactive parts of the preview pages (M4, M5 and /design-check).

import { createContext, useContext, useEffect, useState } from "react";
import { m, LazyMotion, domAnimation } from "motion/react";
import { Dialog } from "@base-ui/react/dialog";
import { Tooltip } from "@base-ui/react/tooltip";
import { X } from "lucide-react";
import { GlowCard as GlowCardClient } from "./mk-hooks";
import { HeroGlow } from "./hero-glow";

/** Theme of the current preview page, provided by MkShell. */
export const MkThemeContext = createContext<"light" | "dark">("light");

export function ThemedHeroGlow({ label }: { label: string }) {
  return <HeroGlow label={label} dark={useContext(MkThemeContext) === "dark"} />;
}

export type PlanCard = {
  id: string; name: string; task: string; href: string; lang?: "en" | "ar";
  plans: { name: string; price: string; period?: string; note?: string }[];
  yearly?: { name: string; price: string; period?: string; note?: string }[];
};

/**
 * M4: monthly / yearly toggle with an animated pill, and one card per product.
 * Prices are copied exactly from each product's own pricing page (lib/marketing/prices.ts);
 * a product that publishes none shows only the link to its pricing page.
 */
export function BillingPlans({ labels, plans }: { labels: { monthly: string; yearly: string; period: string; seePrices: string; seePricing: string; opensNewTab: string }; plans: PlanCard[] }) {
  const [period, setPeriod] = useState<"monthly" | "yearly">("monthly");
  return (
    <LazyMotion features={domAnimation} strict>
      <div className="mk-toggle" role="radiogroup" aria-label={labels.period}>
        {(["monthly", "yearly"] as const).map((p) => (
          <button key={p} type="button" role="radio" aria-checked={period === p} className={period === p ? "is-on" : undefined} onClick={() => setPeriod(p)}>
            {period === p && <m.span layoutId="mk-toggle-pill" className="mk-toggle-pill" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
            <span>{labels[p]}</span>
          </button>
        ))}
      </div>
      <div className="mk-plans">
        {plans.map((p) => {
          // Yearly prices replace the monthly ones only where the product publishes them.
          const shown = period === "yearly" && p.yearly?.length ? p.plans.map((pl) => p.yearly!.find((y) => y.name === pl.name) ?? pl) : p.plans;
          return (
            <GlowCardClient key={p.id} className="mk-plan">
              <h2>{p.name}</h2>
              <p className="mk-muted">{p.task}</p>
              {shown.length > 0 && (
                <ul className="mk-price-list" lang={p.lang} dir={p.lang === "ar" ? "rtl" : p.lang === "en" ? "ltr" : undefined}>
                  {shown.map((pl) => (
                    <li key={pl.name}>
                      <span className="mk-price-name">{pl.name}</span>
                      <span className="mk-price"><b>{pl.price}</b>{pl.period && <span> {pl.period}</span>}</span>
                      {pl.note && <small className="mk-muted">{pl.note}</small>}
                    </li>
                  ))}
                </ul>
              )}
              <a className="mk-btn mk-btn-ghost" href={p.href} target="_blank" rel="noopener noreferrer">{shown.length ? labels.seePrices : labels.seePricing}<span className="sr-only">{labels.opensNewTab}</span></a>
            </GlowCardClient>
          );
        })}
      </div>
    </LazyMotion>
  );
}

/** M5 and /design-check: dialog (fade + scale .96 to 1 in .2s), tooltip (.12s), drawer (cubic-bezier(.32,.72,0,1)). */
export function MotionDemos({ labels }: { labels: { dialog: string; dialogBody: string; tooltip: string; tooltipText: string; drawer: string; drawerBody: string; close: string } }) {
  return (
    <Tooltip.Provider delay={200}>
      <div className="mk-demo-row">
        <Dialog.Root>
          <Dialog.Trigger className="mk-btn mk-btn-ghost">{labels.dialog}</Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Backdrop className="mk-dialog-backdrop" />
            <Dialog.Popup className="mk-dialog mk">
              <Dialog.Title className="mk-dialog-title">{labels.dialog}</Dialog.Title>
              <Dialog.Description className="mk-muted">{labels.dialogBody}</Dialog.Description>
              <Dialog.Close className="mk-btn mk-btn-primary mk-btn-sm">{labels.close}</Dialog.Close>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
        <Tooltip.Root>
          <Tooltip.Trigger className="mk-btn mk-btn-ghost">{labels.tooltip}</Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Positioner sideOffset={8}>
              <Tooltip.Popup className="mk-tooltip">{labels.tooltipText}</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
        <Dialog.Root>
          <Dialog.Trigger className="mk-btn mk-btn-ghost">{labels.drawer}</Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Backdrop className="mk-dialog-backdrop" />
            <Dialog.Popup className="mk-drawer mk">
              <Dialog.Title className="mk-dialog-title">{labels.drawer}</Dialog.Title>
              <Dialog.Description className="mk-muted">{labels.drawerBody}</Dialog.Description>
              <Dialog.Close className="mk-icon-btn" aria-label={labels.close}><X size={16} aria-hidden="true" /></Dialog.Close>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      </div>
    </Tooltip.Provider>
  );
}

/** M5 Method: contents list whose active entry follows the section in view. */
export function StickyContents({ items, label }: { items: { id: string; title: string }[]; label: string }) {
  const [active, setActive] = useState(items[0]?.id);
  useEffect(() => {
    const io = new IntersectionObserver((es) => { const v = es.filter((e) => e.isIntersecting); if (v[0]) setActive(v[0].target.id); }, { rootMargin: "-100px 0px -60% 0px" });
    for (const i of items) { const el = document.getElementById(i.id); if (el) io.observe(el); }
    return () => io.disconnect();
  }, [items]);
  return (
    <nav className="mk-contents" aria-label={label}>
      <p>{label}</p>
      <ol>{items.map((i) => <li key={i.id}><a href={`#${i.id}`} aria-current={active === i.id ? "location" : undefined}>{i.title}</a></li>)}</ol>
    </nav>
  );
}
