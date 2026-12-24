"use client";

// P6.0 to P6.4: one editor for page text, the announcement bar, product text and the switch messages.
// Draft, preview in both languages, publish (Super Admin, step-up, reason), history with restore,
// go back to the built-in text. Nothing goes live from a save. API: /api/v1/admin/content/entry.
import { Fragment, useCallback, useEffect, useId, useRef, useState, type FormEvent } from "react";
import type { AdminLocale } from "@/lib/admin/copy";
import { contentCopy } from "@/lib/admin/content-copy";
import { AdminTime } from "./ui/admin-time";
import { useUnsavedGuard } from "./ui/use-unsaved-guard";
import { ReasonConfirm } from "./admin-reason-confirm";
import { useAdminToast } from "./ui/admin-toast";

type Lang = "en" | "ar";
type Values = Record<string, string>;
type Both = Record<Lang, Values>;
type Field = { name: string; kind: "text" | "long" | "lines" | "url" | "datetime"; max: number; required: boolean; shared?: boolean; label: Record<Lang, string> };
type Version = { id: number; locale: Lang; publishedAt: string; publishedBy: string | null };
type Data = { key: string; fields: Field[]; builtIn: Both; published: Both | null; draft: Both | null; versions: Version[] };

const URL_ = "/api/v1/admin/content/entry";
type Sent = "ok" | "ended" | "stepup" | "refused" | "failed";

async function send(method: string, body: unknown): Promise<Sent> {
  try {
    const res = await fetch(URL_, { method, credentials: "same-origin", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (res.ok) return "ok";
    if (res.status === 401) return "ended";
    if (res.status === 403) {
      const j = (await res.json().catch(() => null)) as { error?: { code?: string } } | null;
      return j?.error?.code === "step_up_required" ? "stepup" : "failed";
    }
    return res.status === 400 || res.status === 409 || res.status === 422 ? "refused" : "failed";
  } catch {
    return "failed";
  }
}

async function fetchEntry(key: string): Promise<Data | "failed" | "ended"> {
  try {
    const res = await fetch(`${URL_}?key=${encodeURIComponent(key)}`, { credentials: "same-origin", cache: "no-store" });
    if (res.status === 401) return "ended";
    const j = (await res.json().catch(() => null)) as { data?: Data } | null;
    return res.ok && j?.data && Array.isArray(j.data.fields) ? j.data : "failed";
  } catch {
    return "failed";
  }
}

/** Draft over published over built-in, per language. */
function start(d: Data): Both {
  const pick = (l: Lang): Values => ({ ...d.builtIn[l], ...(d.published?.[l] ?? {}), ...(d.draft?.[l] ?? {}) });
  return { en: pick("en"), ar: pick("ar") };
}

export function AdminContentEditor({ contentKey, name, locale, canEdit, canPublish, onStepUp, onSessionEnd }: {
  contentKey: string; name: string; locale: AdminLocale; canEdit: boolean; canPublish: boolean; onStepUp: (retry: () => void) => void; onSessionEnd: () => void;
}) {
  const C = contentCopy[locale];
  const ids = useId();
  const toast = useAdminToast();
  const [data, setData] = useState<Data | null | "failed">(null);
  const [vals, setVals] = useState<Both>({ en: {}, ar: {} });
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [ask, setAsk] = useState<{ kind: "publish" | "reset" } | { kind: "restore"; at: string } | null>(null);
  const baseline = useRef("");
  const ended = useRef(onSessionEnd);
  const stepUp = useRef(onStepUp);
  useEffect(() => { ended.current = onSessionEnd; stepUp.current = onStepUp; }, [onSessionEnd, onStepUp]);

  const take = useCallback((r: Data | "failed" | "ended") => {
    if (r === "ended") { ended.current(); return; }
    setData(r);
    if (r !== "failed") { const s = start(r); baseline.current = JSON.stringify(s); setVals(s); }
  }, []);
  useEffect(() => {
    let live = true;
    void fetchEntry(contentKey).then((r) => { if (live) take(r); });
    return () => { live = false; };
  }, [contentKey, take]);
  const reload = () => { void fetchEntry(contentKey).then(take); };

  const ready = data !== null && data !== "failed";
  useUnsavedGuard(`content-${contentKey}`, ready && (JSON.stringify(vals) !== baseline.current || reason.trim() !== ""));

  const setField = (f: Field, l: Lang, v: string) => setVals((old) => {
    const next = { en: { ...old.en }, ar: { ...old.ar } };
    if (f.shared) { next.en[f.name] = v; next.ar[f.name] = v; } else next[l][f.name] = v;
    return next;
  });

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setNote(C.saving);
    const r = await send("PUT", { key: contentKey, values: vals, reason: reason.trim() });
    setBusy(false);
    if (r === "ended") { ended.current(); return; }
    setNote(r === "ok" ? C.saved : r === "refused" ? C.refused : C.saveFailed);
    if (r === "ok") { setReason(""); reload(); }
  };
  const discard = async () => {
    if (busy) return;
    setBusy(true);
    const r = await send("DELETE", { key: contentKey, reason: reason.trim() || "Discard draft" });
    setBusy(false);
    if (r === "ended") { ended.current(); return; }
    setNote(r === "ok" ? C.discarded : r === "refused" ? C.refused : C.saveFailed);
    if (r === "ok") { setReason(""); reload(); }
  };
  async function go(a: NonNullable<typeof ask>, why: string, retried = false): Promise<void> {
    setBusy(true);
    const body = a.kind === "restore" ? { key: contentKey, action: "restore", at: a.at, reason: why } : { key: contentKey, action: a.kind, reason: why };
    const r = await send("POST", body);
    setBusy(false);
    if (r === "ended") { ended.current(); return; }
    if (r === "stepup" && !retried) { stepUp.current(() => void go(a, why, true)); return; }
    if (r !== "ok") { setNote(r === "refused" ? C.publishFailed : C.saveFailed); return; }
    setAsk(null);
    setNote("");
    toast.success(a.kind === "publish" ? C.published : a.kind === "restore" ? C.restored : C.wasReset);
    reload();
  }

  if (data === null) return <p role="status">{C.loading}</p>;
  if (data === "failed") return <p role="alert">{C.failed} <button type="button" className="admin-button secondary" onClick={reload}>{C.retry}</button></p>;

  const source = data.draft ? C.sourceDraft : data.published ? C.sourcePublished : C.sourceBuiltIn;
  const langs: Lang[] = ["en", "ar"];
  // Versions come in pairs (same time, both languages): one row per time.
  const times = Array.from(new Set(data.versions.map((v) => v.publishedAt)));

  return (
    <section className="admin-content-editor" aria-label={name}>
      <p className="admin-hint">{source}</p>
      <form onSubmit={save}>
        <div className="admin-content-grid">
          {data.fields.map((f) => (
            <Fragment key={f.name}>
              {(f.shared ? (["en"] as Lang[]) : langs).map((l) => {
                const id = `${ids}-${f.name}-${l}`;
                const dir = f.shared || l === "en" ? "ltr" : "rtl";
                const val = vals[l][f.name] ?? "";
                const label = f.shared ? f.label[locale] : `${f.label[locale]} (${l === "en" ? C.english : C.arabic})`;
                return (
                  <p key={id} className={f.shared ? "admin-field is-shared" : "admin-field"}>
                    <label htmlFor={id}>{label}{f.shared ? ` · ${C.sharedNote}` : ""}</label>
                    {f.kind === "long" || f.kind === "lines" ? (
                      <textarea id={id} rows={f.kind === "lines" ? 4 : 3} maxLength={f.max} value={val} dir={dir} lang={l} readOnly={!canEdit} data-main-action={f.name === data.fields[0]?.name && l === "en" ? "" : undefined} onChange={(e) => setField(f, l, e.target.value)} />
                    ) : (
                      <input id={id} type={f.kind === "datetime" ? "datetime-local" : f.kind === "url" ? "url" : "text"} maxLength={f.max} value={val} dir={dir} lang={l} readOnly={!canEdit} data-main-action={f.name === data.fields[0]?.name && l === "en" ? "" : undefined} onChange={(e) => setField(f, l, e.target.value)} />
                    )}
                  </p>
                );
              })}
            </Fragment>
          ))}
        </div>
        {canEdit && (
          <>
            <p className="admin-field">
              <label htmlFor={`${ids}-why`}>{C.reason}</label>
              <input id={`${ids}-why`} type="text" maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} />
            </p>
            <p className="admin-actions">
              <button type="submit" className="admin-button" aria-disabled={busy}>{C.save}</button>
              {data.draft && <button type="button" className="admin-button secondary" aria-disabled={busy} onClick={() => void discard()}>{C.discard}</button>}
            </p>
          </>
        )}
      </form>

      <h3>{C.preview}</h3>
      <p className="admin-hint">{C.previewIntro}</p>
      <div className="admin-content-preview">
        {langs.map((l) => (
          <article key={l} dir={l === "ar" ? "rtl" : "ltr"} lang={l} className="admin-content-preview-card">
            <h4>{l === "en" ? C.english : C.arabic}</h4>
            <dl>
              {data.fields.map((f) => (
                <Fragment key={f.name}>
                  <dt>{f.label[l]}</dt>
                  <dd>{(vals[l][f.name] ?? "").trim() || C.empty}</dd>
                </Fragment>
              ))}
            </dl>
          </article>
        ))}
      </div>

      {canPublish && (
        <p className="admin-actions">
          {data.draft && <button type="button" className="admin-button secondary" aria-expanded={ask?.kind === "publish"} onClick={() => setAsk(ask?.kind === "publish" ? null : { kind: "publish" })}>{C.publish}</button>}
          {data.published && <button type="button" className="admin-button secondary" aria-expanded={ask?.kind === "reset"} onClick={() => setAsk(ask?.kind === "reset" ? null : { kind: "reset" })}>{C.reset}</button>}
        </p>
      )}

      <h3>{C.history}</h3>
      {times.length === 0 ? <p>{C.noHistory}</p> : (
        <ul className="admin-content-history">
          {times.map((at) => {
            const by = data.versions.find((v) => v.publishedAt === at)?.publishedBy;
            return (
              <li key={at}>
                <AdminTime iso={at} locale={locale} />{by ? ` · ${C.by(by)}` : ""}{" "}
                {canPublish && <button type="button" className="admin-button secondary" onClick={() => setAsk({ kind: "restore", at })}>{C.restore}</button>}
              </li>
            );
          })}
        </ul>
      )}

      {canPublish && ask && (
        <ReasonConfirm
          locale={locale} saving={busy}
          confirmLabel={ask.kind === "publish" ? C.publish : ask.kind === "restore" ? C.restore : C.reset} savingLabel={C.saving} cancelLabel={C.cancel}
          title={ask.kind === "publish" ? C.publishTitle(name) : ask.kind === "restore" ? C.restoreTitle(name, ask.at.slice(0, 16).replace("T", " ")) : C.resetTitle(name)}
          preview={[[C.page, name], [C.change, ask.kind === "publish" ? C.draftToLive : ask.kind === "restore" ? C.versionToLive : C.builtInToLive]]}
          onConfirm={(why) => void go(ask, why)}
          onCancel={() => setAsk(null)}
        />
      )}
      <p className="admin-status" role="status" aria-live="polite">{note}</p>
    </section>
  );
}
