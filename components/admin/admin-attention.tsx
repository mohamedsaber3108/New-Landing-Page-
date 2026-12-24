// Overview blocks of redesign P5: needs attention, trends, my work, recent activity.
// Every number says what it counts and links to the list it came from. An unreadable number says so.
import type { Attention } from "@/lib/api/admin-attention";
import type { AdminLocale } from "@/lib/admin/copy";
import { attentionCopy } from "@/lib/admin/screens-copy";
import { sectionPath, type AdminSection } from "@/lib/admin/nav";
import { AdminTime } from "./ui/admin-time";

type Open = (section: AdminSection, search: string) => void;

function Link({ section, search, label, onOpen, children }: { section: string; search: string; label: string; onOpen: Open; children: React.ReactNode }) {
  const s = section as AdminSection;
  return (
    <a href={sectionPath(s) + search} aria-label={label} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return; e.preventDefault(); onOpen(s, search); }}>
      {children}
    </a>
  );
}

/** Sparkline-free trend bar: two CSS bars, now and before, scaled to the larger one. */
function Bars({ now, before }: { now: number; before: number }) {
  const max = Math.max(now, before, 1);
  return (
    <span className="admin-trend-bars" aria-hidden="true">
      <span className="admin-trend-bar is-now" style={{ inlineSize: `${(now / max) * 100}%` }} />
      <span className="admin-trend-bar is-before" style={{ inlineSize: `${(before / max) * 100}%` }} />
    </span>
  );
}

export function AttentionBlocks({ data, locale, onOpen, actionLabel }: { data: Pick<Attention, "attention" | "trends" | "mine" | "recent">; locale: AdminLocale; onOpen: Open; actionLabel: (action: string) => string }) {
  const c = attentionCopy[locale];
  const nonZero = data.attention.filter((a) => !a.ok || a.count > 0);
  return (
    <div className="admin-attention">
      {data.attention.length > 0 && (
        <section aria-labelledby="att-h" className="admin-attention-block">
          <h2 id="att-h">{c.attentionTitle}</h2>
          {nonZero.length === 0 ? <p>{c.nothing}</p> : (
            <ul className="admin-cards" role="list">
              {nonZero.map((a) => {
                const k = c.items[a.id];
                return (
                  <li key={a.id} className={"admin-card" + (a.ok ? "" : " is-error")} data-attention={a.id}>
                    <h3>{k.title}</h3>
                    <p className="admin-card-value" dir="auto">{a.ok ? c.count(a.count) : c.unreadable}</p>
                    <p className="admin-card-definition">{k.definition}</p>
                    <Link section={a.section} search={a.search} label={c.open(k.title)} onOpen={onOpen}>{c.go}</Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
      {data.mine && (
        <section aria-labelledby="mine-h" className="admin-attention-block" data-block="mine">
          <h2 id="mine-h">{c.mineTitle}</h2>
          <p className="admin-card-value" dir="auto">{data.mine.ok ? c.count(data.mine.count) : c.unreadable}</p>
          <p className="admin-card-definition">{data.mine.ok && data.mine.count === 0 ? c.mineEmpty : c.mineDefinition}</p>
          <Link section={data.mine.section} search={data.mine.search} label={c.open(c.mineTitle)} onOpen={onOpen}>{c.go}</Link>
        </section>
      )}
      {data.trends.length > 0 && (
        <section aria-labelledby="trend-h" className="admin-attention-block" data-block="trends">
          <h2 id="trend-h">{c.trendsTitle}</h2>
          <p className="admin-card-definition">{c.trendDefinition}</p>
          <ul className="admin-trends" role="list">
            {data.trends.map((t) => (
              <li key={t.id} data-trend={t.id}>
                <h3>{c.trend[t.id]}</h3>
                {t.ok ? (
                  <dl>
                    <div><dt>{c.last7}</dt><dd>{c.change(t.days7, t.before7)}<Bars now={t.days7} before={t.before7} /></dd></div>
                    <div><dt>{c.last30}</dt><dd>{c.change(t.days30, t.before30)}<Bars now={t.days30} before={t.before30} /></dd></div>
                  </dl>
                ) : <p>{c.unreadable}</p>}
                <Link section={t.section} search={t.search} label={c.open(c.trend[t.id])} onOpen={onOpen}>{c.go}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {data.recent && (
        <section aria-labelledby="recent-h" className="admin-attention-block" data-block="recent">
          <h2 id="recent-h">{c.recentTitle}</h2>
          <p className="admin-card-definition">{c.recentDefinition}</p>
          {!data.recent.ok ? <p>{c.unreadable}</p> : data.recent.rows.length === 0 ? <p>{c.recentNone}</p> : (
            <ol className="admin-recent">
              {data.recent.rows.map((r) => (
                <li key={r.id}><AdminTime iso={r.ts} locale={locale} /> <span>{actionLabel(r.action)}</span></li>
              ))}
            </ol>
          )}
          <Link section="audit" search="" label={c.openLog} onOpen={onOpen}>{c.openLog}</Link>
        </section>
      )}
    </div>
  );
}
