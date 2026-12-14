"use client";

// Interactive parts of the preview pages (M4, M5 and /design-check).

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { m, LazyMotion, domAnimation } from "motion/react";
import { Dialog } from "@base-ui/react/dialog";
import { Tooltip } from "@base-ui/react/tooltip";
import { Check, Info, X } from "lucide-react";
import { GlowCard as GlowCardClient } from "./mk-hooks";
import { HeroGlow } from "./hero-glow";

/** Theme of the current preview page, provided by MkShell. */
export const MkThemeContext = createContext<"light" | "dark">("light");

export function ThemedHeroGlow({ label }: { label: string }) {
  return <HeroGlow label={label} dark={useContext(MkThemeContext) === "dark"} />;
}

export type PlanCard = { id: string; name: string; task: string; features: readonly string[]; href: string };

/** M4: monthly / yearly toggle with an animated pill, and the plan cards it controls. */
export function BillingPlans({ labels, plans }: { labels: { monthly: string; yearly: string; period: string; open: string; todo?: string; priceMonthly?: string; priceYearly?: string; opensNewTab: string }; plans: PlanCard[] }) {
  const [period, setPeriod] = useState<"monthly" | "yearly">("yearly");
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
        {plans.map((p) => (
          <GlowCardClient key={p.id} className="mk-plan">
            <h2>{p.name}</h2>
            <p className="mk-muted">{p.task}</p>
            {/* No prices on this site yet: the owner supplies them (shown as TODO, never invented). */}
            {labels.todo && <p className="mk-todo"><Info size={16} aria-hidden="true" /><span><strong>{labels.todo}</strong> {period === "monthly" ? labels.priceMonthly : labels.priceYearly}</span></p>}
            <ul className="mk-ticks">{p.features.map((f) => <li key={f}><Check size={14} aria-hidden="true" />{f}</li>)}</ul>
            <a className="mk-btn mk-btn-ghost" href={p.href} target="_blank" rel="noopener noreferrer">{labels.open}<span className="sr-only">{labels.opensNewTab}</span></a>
          </GlowCardClient>
        ))}
      </div>
    </LazyMotion>
  );
}

/** M4: customer card; a muted clip plays only while the card is hovered or focused. */
export function StoryCard({ title, body, video, poster, todo }: { title: string; body: string; video?: string; poster?: string; todo?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const play = () => { if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) void ref.current?.play().catch(() => {}); };
  const stop = () => { const v = ref.current; if (v) { v.pause(); v.currentTime = 0; } };
  return (
    // Hover and focus only start a muted preview clip; there is no action to take.
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <article className="mk-card mk-story" onPointerEnter={play} onPointerLeave={stop} onFocus={play} onBlur={stop}>
      <div className="mk-story-media">
        {video ? <video ref={ref} src={video} poster={poster} muted loop playsInline preload="none" disablePictureInPicture aria-hidden="true" /> : <span aria-hidden="true" />}
      </div>
      <h3>{title}</h3>
      <p className="mk-muted">{body}</p>
      {todo && <p className="mk-todo"><strong>TODO</strong> {todo}</p>}
    </article>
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
