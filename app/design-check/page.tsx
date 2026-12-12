// M0: /design-check shows every marketing token and pattern in one place. Not indexed.
import type { Metadata } from "next";
import { MkShell } from "@/components/marketing/mk-shell";
import { GlowCard, Reveal } from "@/components/marketing/mk-hooks";
import { MotionDemos, ThemedHeroGlow } from "@/components/marketing/mk-client";
import { MK_PAGES } from "@/lib/marketing/page-labels";
import { previewMetadata } from "@/lib/marketing/routes";
import { requestLocale } from "@/lib/request-locale";
import "@/components/marketing/marketing.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = previewMetadata("Design check");

const COLORS = ["--mk-bg-0", "--mk-bg-1", "--mk-bg-2", "--mk-bg-3", "--mk-text-1", "--mk-text-2", "--mk-text-3", "--mk-accent", "--mk-accent-2", "--mk-border-1", "--mk-border-2", "--mk-border-3"];
const RADII = ["--mk-r4", "--mk-r6", "--mk-r8", "--mk-r12", "--mk-r16", "--mk-r24", "--mk-r32", "--mk-pill"];
const TYPE: [string, string][] = [["Hero 64/64 510", "mk-h-hero"], ["Page 48/48 510", "mk-h1"], ["Section", "mk-h2"], ["Card title", "mk-h3"]];

export default async function DesignCheck() {
  const locale = await requestLocale();
  return (
    <MkShell locale={locale} path="/design-check">
      <div className="mk-wrap mk-section mk-dc" dir="ltr" lang="en">
        <h1 className="mk-h1">Design check</h1>
        <p className="mk-muted">Marketing tokens (components/marketing/marketing.css). Each token notes whether it comes from Linear, from USAM, or is inferred.</p>

        <h2 className="mk-h2">Colour (USAM palette, current theme)</h2>
        <div className="mk-dc-swatches">{COLORS.map((c) => <div key={c}><span style={{ background: `var(${c})` }} /><code>{c}</code></div>)}</div>

        <h2 className="mk-h2">Type: Inter, cv01 + ss03, weights 400 / 510 / 590</h2>
        {TYPE.map(([label, cls]) => <p key={cls} className={cls}>{label}</p>)}
        <p style={{ fontWeight: 400 }}>Regular 400 body text.</p>
        <p style={{ fontWeight: 510 }}>Medium 510.</p>
        <p style={{ fontWeight: 590 }}>Semibold 590.</p>

        <h2 className="mk-h2">Radii 4, 6, 8, 12, 16, 24, 32, pill</h2>
        <div className="mk-dc-radii">{RADII.map((r) => <div key={r} style={{ borderRadius: `var(${r})` }}><code>{r}</code></div>)}</div>

        <h2 className="mk-h2">Widths</h2>
        <div className="mk-dc-bar" style={{ maxWidth: "var(--mk-content)" }}>content 1024px</div>
        <div className="mk-dc-bar" style={{ maxWidth: "var(--mk-prose)" }}>prose 624px</div>

        <h2 className="mk-h2">Buttons (hover: brightness and a 1px lift)</h2>
        <div className="mk-actions"><a className="mk-btn mk-btn-primary" href="#top">Filled pill</a><a className="mk-btn mk-btn-ghost" href="#top">Ghost pill</a></div>

        <h2 className="mk-h2">Pointer glow cards (--mask-x, --mask-y)</h2>
        <div className="mk-grid-3">{[1, 2, 3].map((n) => <GlowCard key={n}><h3 className="mk-h3">Card {n}</h3><p className="mk-muted">Move the pointer over the card.</p></GlowCard>)}</div>

        <h2 className="mk-h2">Reveal on scroll (rootMargin 250px, fade + 12px rise, once)</h2>
        <div className="mk-grid-3">{[1, 2, 3].map((n) => <Reveal key={n} className="mk-card"><p>Reveal {n}</p></Reveal>)}</div>

        <h2 className="mk-h2">Motion: ease-out-quad .25,.46,.45,.94 · ease-out-expo .19,1,.22,1 · drawer .32,.72,0,1 · .1s / .16s / .25s</h2>
        <MotionDemos labels={MK_PAGES.en.demos} />

        <h2 className="mk-h2">HeroGlow (WebGL2, static fallback)</h2>
        <ThemedHeroGlow label="USAM logo" />
      </div>
    </MkShell>
  );
}
