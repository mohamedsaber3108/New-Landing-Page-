"use client";

// R13c: policy text editing, per policy and language. "Edit text" (policies:edit-draft)
// loads GET /api/v1/admin/policies/draft (the saved draft, else the text in force)
// and saves a draft with PUT (audited, reason required) or discards it with DELETE.
// The built-in sections stay; only their text changes. "Publish draft"
// (policies:publish, Super Admin, step-up) sends POST /api/v1/admin/policies with
// fromDraft and a new version name. Nothing goes live from a save.
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { useUnsavedGuard } from "./ui/use-unsaved-guard";
import type { AdminCopy, AdminLocale } from "@/lib/admin/copy";
import type { PolicyRow } from "./admin-policies";
import { AdminState } from "./admin-state";
import { ReasonConfirm } from "./admin-reason-confirm";
import { guardCopy } from "@/lib/admin/guard-copy";
import { useAdminToast } from "./ui/admin-toast";

type Text = { title: string; scope: string; appliesTo: string; sections: { id: string; heading: string; body: string[] }[] };
type Form = { title: string; scope: string; appliesTo: string; sections: { id: string; heading: string; body: string }[] };
type Loaded = { source: "draft" | "current"; text: Text };

const DRAFT = "/api/v1/admin/policies/draft";

/** Paragraphs are separated by an empty line in the editor. */
export function toForm(t: Text): Form {
  return { title: t.title, scope: t.scope, appliesTo: t.appliesTo, sections: t.sections.map((s) => ({ id: s.id, heading: s.heading, body: s.body.join("\n\n") })) };
}
export function fromForm(f: Form): Text {
  return {
    title: f.title.trim(), scope: f.scope.trim(), appliesTo: f.appliesTo.trim(),
    sections: f.sections.map((s) => ({ id: s.id, heading: s.heading.trim(), body: s.body.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean) })),
  };
}

type Sent = "ok" | "ended" | "stepup" | "refused" | "failed";
async function send(method: string, url: string, body: unknown): Promise<Sent> {
  try {
    const res = await fetch(url, { method, credentials: "same-origin", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (res.ok) return "ok";
    if (res.status === 401) return "ended";
    if (res.status === 403) {
      const j = (await res.json().catch(() => null)) as { error?: { code?: string } } | null;
      return j?.error?.code === "step_up_required" ? "stepup" : "failed";
    }
    if (res.status === 400 || res.status === 409 || res.status === 422) return "refused";
    return "failed";
  } catch {
    return "failed";
  }
}

export function AdminPolicyEditor({
  t, locale, row, canPublish, onStepUp, onSessionEnd, onPublished,
}: { t: AdminCopy; locale: AdminLocale; row: PolicyRow; canPublish: boolean; onStepUp: (retry: () => void) => void; onSessionEnd: () => void; onPublished: () => void }) {
  const P = t.policies;
  const E = P.editor;
  const ids = useId();
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState<Loaded | null | "failed">(null);
  const [form, setForm] = useState<Form | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [askPublish, setAskPublish] = useState(false);
  const [version, setVersion] = useState("");
  const baseline = useRef("");
  const toast = useAdminToast();
  const ended = useRef(onSessionEnd);
  const stepUp = useRef(onStepUp);
  const editBtn = useRef<HTMLButtonElement>(null);
  useEffect(() => { ended.current = onSessionEnd; }, [onSessionEnd]);
  useEffect(() => { stepUp.current = onStepUp; }, [onStepUp]);

  useUnsavedGuard(`policy-${row.policyType}-${row.locale}`, open && form !== null && (JSON.stringify(form) !== baseline.current || reason.trim() !== ""));
  const policy = P.types[row.policyType as keyof typeof P.types] ?? row.policyType;
  const lang = P.languages[row.locale as "en" | "ar"] ?? row.locale;
  const q = `${DRAFT}?type=${encodeURIComponent(row.policyType)}&locale=${encodeURIComponent(row.locale)}`;

  const load = async () => {
    setLoaded(null);
    try {
      const res = await fetch(q, { credentials: "same-origin", cache: "no-store" });
      if (res.status === 401) { ended.current(); return; }
      const j = (await res.json().catch(() => null)) as { data?: Loaded } | null;
      if (!res.ok || !j?.data?.text) { setLoaded("failed"); return; }
      setLoaded(j.data);
      const f = toForm(j.data.text);
      baseline.current = JSON.stringify(f);
      setForm(f);
    } catch {
      setLoaded("failed");
    }
  };

  const toggle = () => {
    const next = !open;
    setOpen(next);
    setNote("");
    if (next) void load();
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || !form) return;
    setBusy(true);
    setNote(E.saving);
    const r = await send("PUT", DRAFT, { policyType: row.policyType, locale: row.locale, text: fromForm(form), reason: reason.trim() });
    setBusy(false);
    if (r === "ended") { ended.current(); return; }
    if (r === "refused") { setNote(E.refused); return; }
    if (r !== "ok") { setNote(E.saveFailed); return; }
    setNote(E.saved);
    if (form) baseline.current = JSON.stringify(form);
    setReason("");
    setLoaded((l) => (l && l !== "failed" ? { ...l, source: "draft" } : l));
  };

  const discard = async () => {
    if (busy) return;
    setBusy(true);
    const r = await send("DELETE", DRAFT, { policyType: row.policyType, locale: row.locale, reason: reason.trim() });
    setBusy(false);
    if (r === "ended") { ended.current(); return; }
    if (r === "refused") { setNote(E.refused); return; }
    if (r !== "ok") { setNote(E.saveFailed); return; }
    setNote(E.discarded);
    setReason("");
    void load();
  };

  async function publishDraft(why: string, retried = false): Promise<void> {
    setBusy(true);
    const r = await send("POST", "/api/v1/admin/policies", { policyType: row.policyType, locale: row.locale, version: version.trim(), reason: why, fromDraft: true });
    setBusy(false);
    if (r === "ended") { ended.current(); return; }
    if (r === "stepup" && !retried) { stepUp.current(() => void publishDraft(why, true)); return; }
    if (r === "refused") { setNote(E.publishRefused); return; }
    if (r !== "ok") { setNote(E.publishFailed); return; }
    setAskPublish(false);
    setNote("");
    toast.success(E.published(policy, lang, version.trim()));
    setVersion("");
    setOpen(false);
    editBtn.current?.focus();
    onPublished();
  }

  const who = <span className="sr-only">: {policy} ({lang})</span>;
  const field = (key: "title" | "scope" | "appliesTo", label: string, multi: boolean) => (
    <p>
      <label htmlFor={`${ids}-${key}`}>
        {label}<br />
        {multi
          ? <textarea id={`${ids}-${key}`} rows={3} maxLength={2000} value={form?.[key] ?? ""} onChange={(e) => setForm((f) => (f ? { ...f, [key]: e.target.value } : f))} dir={row.locale === "ar" ? "rtl" : "ltr"} lang={row.locale} />
          : <input id={`${ids}-${key}`} type="text" maxLength={200} value={form?.[key] ?? ""} onChange={(e) => setForm((f) => (f ? { ...f, [key]: e.target.value } : f))} dir={row.locale === "ar" ? "rtl" : "ltr"} lang={row.locale} />}
      </label>
    </p>
  );

  return (
    <div className="admin-policy-editor">
      <div className="admin-actions">
        <button ref={editBtn} type="button" className="admin-button secondary" aria-expanded={open} aria-controls={`${ids}-e`} onClick={toggle}>{E.edit}{who}</button>
      </div>
      <p className="admin-status" role="status" aria-live="polite">{note}</p>
      <div id={`${ids}-e`}>
        {open && loaded === null && <AdminState kind="loading" t={t} locale={locale} message={E.loading} />}
        {open && loaded === "failed" && <AdminState kind="error" t={t} locale={locale} message={E.failed} />}
        {open && loaded && loaded !== "failed" && form && (
          <form className="admin-privacy-work" onSubmit={save} aria-labelledby={`${ids}-h`}>
            <h3 id={`${ids}-h`}>{E.heading}</h3>
            <p className="admin-hint">{loaded.source === "draft" ? E.fromDraft : E.fromCurrent}</p>
            {field("title", E.title, false)}
            {field("scope", E.scope, true)}
            {field("appliesTo", E.appliesTo, true)}
            <p className="admin-hint">{E.bodyHint}</p>
            {form.sections.map((s, i) => (
              <fieldset key={s.id}>
                <legend>{E.sectionHeading(i + 1)}</legend>
                <p>
                  <label htmlFor={`${ids}-h${i}`}>
                    {E.sectionHeading(i + 1)}<br />
                    <input id={`${ids}-h${i}`} type="text" maxLength={200} value={s.heading} dir={row.locale === "ar" ? "rtl" : "ltr"} lang={row.locale}
                      onChange={(e) => setForm((f) => (f ? { ...f, sections: f.sections.map((x, j) => (j === i ? { ...x, heading: e.target.value } : x)) } : f))} />
                  </label>
                </p>
                <p>
                  <label htmlFor={`${ids}-b${i}`}>
                    {E.sectionBody(i + 1)}<br />
                    <textarea id={`${ids}-b${i}`} rows={6} value={s.body} dir={row.locale === "ar" ? "rtl" : "ltr"} lang={row.locale}
                      onChange={(e) => setForm((f) => (f ? { ...f, sections: f.sections.map((x, j) => (j === i ? { ...x, body: e.target.value } : x)) } : f))} />
                  </label>
                </p>
              </fieldset>
            ))}
            <p>
              <label htmlFor={`${ids}-why`}>
                {E.reason}<br />
                <input id={`${ids}-why`} type="text" maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} />
              </label>
            </p>
            <p className="admin-actions">
              <button type="submit" className="admin-button" aria-disabled={busy}>{E.save}</button>
              {loaded.source === "draft" && <button type="button" className="admin-button secondary" aria-disabled={busy} onClick={() => void discard()}>{E.discard}</button>}
              {canPublish && loaded.source === "draft" && <button type="button" className="admin-button secondary" aria-expanded={askPublish} onClick={() => setAskPublish(!askPublish)}>{E.publishDraft}</button>}
            </p>
          </form>
        )}
        {open && canPublish && askPublish && loaded && loaded !== "failed" && loaded.source === "draft" && (
          <div>
            <p>
              <label htmlFor={`${ids}-ver`}>
                {E.version}<br />
                <input id={`${ids}-ver`} type="text" maxLength={60} value={version} onChange={(e) => setVersion(e.target.value)} dir="ltr" />
              </label>
            </p>
            <p className="admin-hint">{E.versionHint}</p>
            {version.trim() && (
              <ReasonConfirm
                locale={locale} saving={busy} confirmLabel={E.publishDraft} savingLabel={P.publish.saving} cancelLabel={P.publish.cancel}
                title={E.confirm(policy, lang, version.trim())}
                preview={[
                  [guardCopy[locale].policy, `${policy} (${lang})`],
                  [guardCopy[locale].version, guardCopy[locale].change(row.publishedVersion ?? guardCopy[locale].none, version.trim())],
                ]}
                onConfirm={(why) => { setNote(""); void publishDraft(why); }}
                onCancel={() => { setAskPublish(false); editBtn.current?.focus(); }}
              >
                <p className="admin-hint">{E.confirmHint}</p>
              </ReasonConfirm>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
