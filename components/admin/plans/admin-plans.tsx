"use client";

// Plans and prices (upgrade phase 4): one draft of the whole catalogue, saved, checked, published and restored here.
// Nothing goes live from a save. API: /api/v1/admin/pricing and /api/v1/admin/fx.
import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { AdminLocale } from "@/lib/admin/copy";
import { plansCopy, type PlansTab } from "@/lib/admin/plans-copy";
import { REASON_MAX, cleanReason, reasonOk } from "@/lib/admin/reason";
import { formatMoney } from "@/lib/pricing/format";
import type { Catalogue, Product } from "@/lib/pricing/schema";
import { ReasonConfirm } from "../admin-reason-confirm";
import { AdminButton } from "../ui/admin-button";
import { CheckboxField, SelectField, TextField } from "../ui/admin-form";
import { StatusBadge } from "../ui/admin-status-badge";
import { AdminTime } from "../ui/admin-time";
import { useAdminToast } from "../ui/admin-toast";
import { useUnsavedGuard } from "../ui/use-unsaved-guard";
import { loadPlans, sendPlans, type PlansData } from "./plans-api";
import { PlansMoney } from "./plans-money";
import { PlansPreview } from "./plans-preview";
import { PlansProduct, type Edit } from "./plans-product";

const TABS: PlansTab[] = ["overview", "product", "confirm", "money", "preview", "history"];
const SHOWN_CHANGES = 12;

export function AdminPlans({ locale, canEdit, canPublish, onStepUp, onSessionEnd }: {
  locale: AdminLocale; canEdit: boolean; canPublish: boolean; onStepUp: (retry: () => void) => void; onSessionEnd: () => void;
}) {
  const C = plansCopy[locale];
  const ids = useId();
  const toast = useAdminToast();
  const [data, setData] = useState<PlansData | "failed" | null>(null);
  const [doc, setDoc] = useState<Catalogue | null>(null);
  const [tab, setTab] = useState<PlansTab>("overview");
  const [productId, setProductId] = useState("");
  const [version, setVersion] = useState<number | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ text: string; detail?: string; stale?: boolean }>({ text: "" });
  const [ask, setAsk] = useState<{ kind: "publish" } | { kind: "restore"; id: number; when: string } | null>(null);
  const [baseline, setBaseline] = useState("");
  const end = useRef(onSessionEnd);
  useEffect(() => { end.current = onSessionEnd; }, [onSessionEnd]);

  const take = useCallback((r: PlansData | "failed" | "ended", keepEdits = false) => {
    if (r === "ended") { end.current(); return; }
    setData(r);
    if (r === "failed" || keepEdits) return;
    const c = r.draft?.content ?? r.published?.content ?? null;
    setDoc(c);
    setBaseline(JSON.stringify(c));
  }, []);
  useEffect(() => { let live = true; void loadPlans().then((r) => { if (live) take(r); }); return () => { live = false; }; }, [take]);
  const reload = () => { void loadPlans().then(take); };

  const dirty = doc !== null && JSON.stringify(doc) !== baseline;
  useUnsavedGuard("plans", dirty);
  const edit: Edit = (change) => setDoc((old) => { if (!old) return old; const next = structuredClone(old); change(next); return next; });

  if (data === null) return <p role="status">{C.loading}</p>;
  if (data === "failed") return <p role="alert">{C.failed} <AdminButton variant="secondary" onClick={reload}>{C.retry}</AdminButton></p>;

  const revision = data.draft?.revision ?? 0;
  async function save(body: Record<string, unknown>, why: string) {
    if (busy) return;
    setBusy(true);
    setNote({ text: C.saving });
    const r = await sendPlans("PUT", { ...body, revision, reason: cleanReason(why) });
    setBusy(false);
    if (r.kind === "ended") { onSessionEnd(); return; }
    if (r.kind === "ok") { setReason(""); setNote({ text: C.saved }); reload(); return; }
    // The typed values stay on the screen in every case.
    setNote(r.kind === "conflict" ? { text: C.conflict, stale: true } : r.kind === "refused" ? { text: C.refused, detail: r.message } : { text: C.saveFailed });
  }
  async function discard() {
    if (busy) return;
    setBusy(true);
    const r = await sendPlans("DELETE", { reason: C.discard });
    setBusy(false);
    if (r.kind === "ended") { onSessionEnd(); return; }
    setNote({ text: r.kind === "ok" ? C.discarded : C.saveFailed });
    if (r.kind === "ok") reload();
  }
  async function go(a: NonNullable<typeof ask>, why: string, retried = false): Promise<void> {
    setBusy(true);
    const r = await sendPlans("POST", a.kind === "publish" ? { action: "publish", revision, reason: why } : { action: "restore", version: a.id, reason: why });
    setBusy(false);
    if (r.kind === "ended") { onSessionEnd(); return; }
    if (r.kind === "stepup" && !retried) { onStepUp(() => void go(a, why, true)); return; }
    if (r.kind !== "ok") { setNote({ text: r.message ? C.publishRefused : C.saveFailed, detail: r.message }); setAsk(null); return; }
    setAsk(null);
    toast.success(a.kind === "publish" ? C.published : C.restored);
    setNote({ text: C.reminder });
    reload();
  }

  if (!doc) return (
    <section>
      <p>{C.empty}</p>
      {canEdit && <><p className="admin-hint">{C.loadSeedHint}</p><div className="admin-actions"><AdminButton disabled={busy} onClick={() => void save({ seed: true }, C.seedReason)}>{C.loadSeed}</AdminButton></div></>}
      <p className="admin-status" role="status">{note.text}</p>
    </section>
  );

  const product = doc.products.find((p) => p.id === productId) ?? doc.products[0];
  const published = data.published?.content.products;
  const isNew = (kind: "plans" | "features", id: string) => !published?.find((p) => p.id === product.id)?.[kind].some((x) => x.id === id);
  const open = (id: string) => { setProductId(id); setTab("product"); };

  return (
    <section className="admin-plans">
      <div className="admin-plans-bar">
        <p>{data.draft ? C.draftChanges(data.changes.length) : C.noDraft}{dirty ? ` ${C.unsaved}` : ""}</p>
        {canEdit && (
          <form onSubmit={(e) => { e.preventDefault(); if (dirty && reasonOk(reason)) void save({ content: doc }, reason); }}>
            <TextField id={`${ids}-why`} label={C.reason} value={reason} maxLength={REASON_MAX} onChange={(e) => setReason(e.target.value)} />
            <div className="admin-actions">
              <AdminButton type="submit" disabled={busy || !dirty || !reasonOk(reason)}>{C.save}</AdminButton>
              {data.draft && <AdminButton variant="secondary" disabled={busy} onClick={() => void discard()}>{C.discard}</AdminButton>}
              {canPublish && data.draft && <AdminButton variant="secondary" disabled={busy || dirty} onClick={() => setAsk({ kind: "publish" })}>{C.publish}</AdminButton>}
            </div>
            {canPublish && data.draft && dirty && <p className="admin-hint">{C.saveFirst}</p>}
          </form>
        )}
        <div role="status" className="admin-status">
          {note.text}{note.detail ? <> <bdi dir="ltr">{note.detail}</bdi></> : null}
          {note.stale && <> <AdminButton variant="secondary" onClick={() => { setNote({ text: "" }); reload(); }}>{C.loadLatest}</AdminButton></>}
        </div>
      </div>

      {ask && (
        <ReasonConfirm
          locale={locale} saving={busy} savingLabel={C.saving} cancelLabel={C.cancel} confirmLabel={ask.kind === "publish" ? C.publish : C.restore}
          title={ask.kind === "publish" ? `${C.publishTitle} ${C.publishHint}` : C.restoreTitle(ask.when)}
          preview={ask.kind === "publish" ? [[C.changesLabel, data.changes.slice(0, SHOWN_CHANGES).join(" · ") + (data.changes.length > SHOWN_CHANGES ? ` ${C.moreChanges(data.changes.length - SHOWN_CHANGES)}` : "")], [C.warningsLabel, data.warnings.map((w) => `${w.product} / ${w.plan}: ${C.warnings[w.code]}`).join(" · ") || C.none]] : []}
          onConfirm={(why) => void go(ask, why)} onCancel={() => setAsk(null)}
        />
      )}

      <div className="admin-actions" role="group" aria-label={C.tabsLabel}>
        {TABS.map((k) => <button key={k} type="button" className="admin-button secondary" aria-pressed={tab === k} onClick={() => { setTab(k); setVersion(null); }}>{C.tabs[k]}</button>)}
      </div>
      <h2>{C.tabs[tab]}</h2>

      {tab === "overview" && <Overview doc={doc} C={C} locale={locale} canPublish={canPublish} onOpen={open} edit={edit} />}
      {tab === "product" && (
        <>
          <SelectField id={`${ids}-p`} label={C.product} value={product.id} onChange={(e) => setProductId(e.target.value)}>{doc.products.map((p) => <option key={p.id} value={p.id}>{p.name[locale]}</option>)}</SelectField>
          <PlansProduct key={product.id} product={product} isNew={isNew} C={C} locale={locale} canEdit={canEdit} canPublish={canPublish} busy={busy} edit={edit}
            warnings={data.warnings.filter((w) => w.product === product.id)} preflight={data.preflight[product.id] ?? []}
            onCheck={() => { setBusy(true); void loadPlans(true).then((r) => { setBusy(false); take(r, dirty); }); }} />
        </>
      )}
      {tab === "confirm" && <Confirm doc={doc} C={C} locale={locale} canEdit={canEdit} canPublish={canPublish} edit={edit} />}
      {tab === "money" && <PlansMoney doc={doc} C={C} locale={locale} canEdit={canEdit} canPublish={canPublish} edit={edit} onStepUp={onStepUp} onEnd={onSessionEnd} />}
      {tab === "preview" && <><PlansPreview key={`${version}-${revision}`} C={C} locale={locale} version={version} onEnd={onSessionEnd} />{version !== null && <AdminButton variant="secondary" onClick={() => setVersion(null)}>{C.back}</AdminButton>}</>}
      {tab === "history" && (data.versions.length === 0 ? <p>{C.historyEmpty}</p> : (
        <ul className="admin-content-history">
          {data.versions.map((v, i) => (
            <li key={v.id}>
              <AdminTime iso={v.publishedAt} locale={locale} />{v.publishedBy ? ` · ${C.by(v.publishedBy)}` : ""}
              <p className="admin-hint" dir="ltr">{v.summary}</p>
              <span className="admin-actions">
                <AdminButton variant="secondary" onClick={() => { setVersion(v.id); setTab("preview"); }}>{C.look}</AdminButton>
                {canPublish && i > 0 && <AdminButton variant="secondary" onClick={() => setAsk({ kind: "restore", id: v.id, when: v.publishedAt.slice(0, 16).replace("T", " ") })}>{C.restore}</AdminButton>}
              </span>
            </li>
          ))}
        </ul>
      ))}
    </section>
  );
}

const countOf = (p: Product, s: Product["features"][number]["status"]) => p.features.filter((f) => f.status === s && f.visible).length;

function Overview({ doc, C, locale, canPublish, onOpen, edit }: { doc: Catalogue; C: typeof plansCopy.en; locale: AdminLocale; canPublish: boolean; onOpen: (id: string) => void; edit: Edit }) {
  const ids = useId();
  return (
    <>
      <div className="admin-plans-scroll" role="region" aria-label={C.tabs.overview} tabIndex={0}>
        <table className="admin-table">
          <caption className="sr-only">{C.tabs.overview}</caption>
          <thead><tr>{[C.product, C.plans, C.lowest, C.live, C.waiting, C.held, C.publicState].map((h) => <th scope="col" key={h}>{h}</th>)}</tr></thead>
          <tbody>
            {doc.products.map((p) => {
              const paid = p.plans.filter((x) => x.visible && x.price.usd && x.price.usd.month > 0).sort((a, b) => a.price.usd!.month - b.price.usd!.month)[0];
              return (
                <tr key={p.id}>
                  <th scope="row"><button type="button" className="admin-plans-row" onClick={() => onOpen(p.id)}>{p.name[locale]}</button></th>
                  <td>{p.plans.filter((x) => x.visible).length}</td>
                  <td>{paid && <bdi>{formatMoney(paid.price.usd!.month / 100, "USD", locale)}</bdi>}</td>
                  <td>{countOf(p, "live")}</td><td>{countOf(p, "confirm")}</td><td>{countOf(p, "hold")}</td>
                  <td><StatusBadge tone={p.pricesPublic ? "done" : "waiting"}>{p.pricesPublic ? C.isPublic : C.notPublic}</StatusBadge></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <CheckboxField id={`${ids}-pol`} label={C.policyChecked} hint={canPublish ? C.policyHint : C.ownerOnly} checked={doc.policyChecked} disabled={!canPublish} onChange={(e) => edit((c) => { c.policyChecked = e.target.checked; })} />
    </>
  );
}

function Confirm({ doc, C, locale, canEdit, canPublish, edit }: { doc: Catalogue; C: typeof plansCopy.en; locale: AdminLocale; canEdit: boolean; canPublish: boolean; edit: Edit }) {
  const ids = useId();
  const [filter, setFilter] = useState("");
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const [proof, setProof] = useState("");
  const rows = doc.products.filter((p) => !filter || p.id === filter).flatMap((p) => p.features.filter((f) => f.status !== "live").map((f) => ({ key: `${p.id}/${f.id}`, p, f })));
  const chosen = rows.filter((r) => picked.has(r.key));
  const toggle = (key: string) => setPicked((old) => { const next = new Set(old); if (!next.delete(key)) next.add(key); return next; });
  return (
    <>
      <p>{C.confirmIntro}</p>
      <SelectField id={`${ids}-f`} label={C.product} value={filter} onChange={(e) => { setFilter(e.target.value); setPicked(new Set()); }}>
        <option value="">{C.allProducts}</option>
        {doc.products.map((p) => <option key={p.id} value={p.id}>{p.name[locale]}</option>)}
      </SelectField>
      {canEdit && rows.length > 0 && (
        <div>
          <TextField id={`${ids}-l`} label={C.confirmProof} hint={C.proofHint} dir="ltr" maxLength={300} value={proof} onChange={(e) => setProof(e.target.value)} />
          <div className="admin-actions">
            <AdminButton disabled={!chosen.length || !proof.trim()} onClick={() => {
              edit((c) => { for (const r of chosen) { const f = c.products.find((x) => x.id === r.p.id)?.features.find((x) => x.id === r.f.id); if (f) { f.status = "live"; f.evidence = proof.trim(); } } });
              setPicked(new Set());
            }}>{C.confirmSelected(chosen.length)}</AdminButton>
          </div>
        </div>
      )}
      {rows.length === 0 ? <p>{C.confirmNone}</p> : (
        <ul className="admin-plans-rows">
          {rows.map(({ key, p, f }) => (
            <li key={key}>
              <CheckboxField id={`${ids}-${key.replace("/", "-")}`} label={`${p.name[locale]}: ${f.label[locale]}`} checked={picked.has(key)} disabled={!canEdit || (f.status === "hold" && !canPublish)} onChange={() => toggle(key)} />
              <StatusBadge tone={f.status === "hold" ? "failed" : "waiting"}>{C.status[f.status]}</StatusBadge>
              <span className="admin-hint" dir="auto">{f.evidence}</span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
