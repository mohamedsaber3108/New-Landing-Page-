"use client";

// R14c: FAQ text editor (pages:view to see, pages:edit-draft to save or discard a
// draft, pages:publish to publish it or reset to the built-in text, with step-up).
// The questions keep their number and order; only the text changes. Nothing goes
// live from a save. API: /api/v1/admin/content/faq.
import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from "react";
import type { AdminCopy, AdminLocale } from "@/lib/admin/copy";
import { AdminState } from "./admin-state";
import { ReasonConfirm } from "./admin-reason-confirm";
import { useAdminToast } from "./ui/admin-toast";

type Item = { title: string; body: string };
type Entry = { items: Item[]; updatedBy: string | null; updatedAt: string } | null;
type Data = { builtIn: Item[]; published: Entry; draft: Entry };
type Lang = "en" | "ar";

const URL_ = "/api/v1/admin/content/faq";

const COPY = {
  en: {
    heading: "Page text: FAQ", intro: "Edit the questions and answers on the FAQ page. A save makes a draft; only a Super Admin publishes it.",
    lang: { en: "English", ar: "Arabic" } as Record<Lang, string>, loading: "Loading the text…", failed: "The text could not be loaded.",
    fromDraft: "Showing the saved draft. It is not live.", fromPublished: "Showing the published text (live).", fromBuiltIn: "Showing the built-in text (live; nothing published yet).",
    q: (n: number) => `Question ${n}`, a: (n: number) => `Answer ${n}`,
    reason: "Reason for this change (5 to 200 characters, kept in the audit log)", save: "Save draft", discard: "Discard draft",
    saved: "Draft saved. It is not live.", discarded: "Draft discarded.", refused: "Refused: every question and answer needs text, and a reason is required.", failedSave: "The draft could not be saved.",
    publish: "Publish draft", reset: "Reset to built-in text", saving: "Saving…", cancel: "Cancel",
    confirmPublish: (l: string) => `Publish the draft FAQ (${l}) for every visitor?`, confirmReset: (l: string) => `Show the built-in FAQ (${l}) again for every visitor?`,
    published: (l: string) => `FAQ (${l}) published.`, wasReset: (l: string) => `FAQ (${l}) is back to the built-in text.`, failedPublish: "The change could not be made.",
    page: "Page", change: "Change", draftToLive: "draft → live", builtInToLive: "built-in text → live",
  },
  ar: {
    heading: "نص الصفحة: الأسئلة الشائعة", intro: "عدّل الأسئلة والأجوبة في صفحة الأسئلة الشائعة. الحفظ ينشئ مسودة، والنشر للمشرف العام فقط.",
    lang: { en: "الإنجليزية", ar: "العربية" } as Record<Lang, string>, loading: "جارٍ تحميل النص…", failed: "تعذّر تحميل النص.",
    fromDraft: "هذه هي المسودة المحفوظة، وهي ليست منشورة.", fromPublished: "هذا هو النص المنشور حاليًا.", fromBuiltIn: "هذا هو النص المدمج المنشور (لم يُنشر نص آخر بعد).",
    q: (n: number) => `السؤال ${n}`, a: (n: number) => `الجواب ${n}`,
    reason: "سبب هذا التغيير (من 5 إلى 200 حرف، ويُحفظ في سجل التدقيق)", save: "حفظ المسودة", discard: "حذف المسودة",
    saved: "حُفظت المسودة، وهي ليست منشورة.", discarded: "حُذفت المسودة.", refused: "رُفض: يحتاج كل سؤال وجواب إلى نص، والسبب مطلوب.", failedSave: "تعذّر حفظ المسودة.",
    publish: "نشر المسودة", reset: "العودة إلى النص المدمج", saving: "جارٍ الحفظ…", cancel: "إلغاء",
    confirmPublish: (l: string) => `هل تنشر مسودة الأسئلة الشائعة (${l}) لكل الزوار؟`, confirmReset: (l: string) => `هل تعرض الأسئلة الشائعة المدمجة (${l}) من جديد لكل الزوار؟`,
    published: (l: string) => `نُشرت الأسئلة الشائعة (${l}).`, wasReset: (l: string) => `عادت الأسئلة الشائعة (${l}) إلى النص المدمج.`, failedPublish: "تعذّر تنفيذ التغيير.",
    page: "الصفحة", change: "التغيير", draftToLive: "المسودة ← منشور", builtInToLive: "النص المدمج ← منشور",
  },
} as const;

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

async function fetchFaq(lang: Lang): Promise<Data | "failed" | "ended"> {
  try {
    const res = await fetch(`${URL_}?locale=${lang}`, { credentials: "same-origin", cache: "no-store" });
    if (res.status === 401) return "ended";
    const j = (await res.json().catch(() => null)) as { data?: Data } | null;
    return res.ok && j?.data && Array.isArray(j.data.builtIn) ? j.data : "failed";
  } catch {
    return "failed";
  }
}

export function AdminFaqEditor({ t, locale, canEdit, canPublish, onStepUp, onSessionEnd }: {
  t: AdminCopy; locale: AdminLocale; canEdit: boolean; canPublish: boolean; onStepUp: (retry: () => void) => void; onSessionEnd: () => void;
}) {
  const C = COPY[locale];
  const ids = useId();
  const [lang, setLang] = useState<Lang>(locale);
  const [data, setData] = useState<Data | null | "failed">(null);
  const [items, setItems] = useState<Item[]>([]);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [ask, setAsk] = useState<"publish" | "reset" | null>(null);
  const toast = useAdminToast();
  const ended = useRef(onSessionEnd);
  const stepUp = useRef(onStepUp);
  useEffect(() => { ended.current = onSessionEnd; stepUp.current = onStepUp; }, [onSessionEnd, onStepUp]);

  const take = useCallback((r: Data | "failed" | "ended") => {
    if (r === "ended") { ended.current(); return; }
    setData(r);
    if (r !== "failed") setItems((r.draft ?? r.published ?? { items: r.builtIn }).items.map((i) => ({ ...i })));
  }, []);
  useEffect(() => {
    let live = true;
    void fetchFaq(lang).then((r) => { if (live) take(r); });
    return () => { live = false; };
  }, [lang, take]);
  const reload = () => { void fetchFaq(lang).then(take); };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setNote(C.saving);
    const r = await send("PUT", { locale: lang, items: items.map((i) => ({ title: i.title.trim(), body: i.body.trim() })), reason: reason.trim() });
    setBusy(false);
    if (r === "ended") { ended.current(); return; }
    setNote(r === "ok" ? C.saved : r === "refused" ? C.refused : C.failedSave);
    if (r === "ok") { setReason(""); reload(); }
  };
  const discard = async () => {
    if (busy) return;
    setBusy(true);
    const r = await send("DELETE", { locale: lang, reason: reason.trim() });
    setBusy(false);
    if (r === "ended") { ended.current(); return; }
    setNote(r === "ok" ? C.discarded : r === "refused" ? C.refused : C.failedSave);
    if (r === "ok") { setReason(""); reload(); }
  };
  async function go(action: "publish" | "reset", why: string, retried = false): Promise<void> {
    setBusy(true);
    const r = await send("POST", { locale: lang, action, reason: why });
    setBusy(false);
    if (r === "ended") { ended.current(); return; }
    if (r === "stepup" && !retried) { stepUp.current(() => void go(action, why, true)); return; }
    if (r !== "ok") { setNote(C.failedPublish); return; }
    setAsk(null);
    setNote("");
    toast.success(action === "publish" ? C.published(C.lang[lang]) : C.wasReset(C.lang[lang]));
    reload();
  }

  const source = data && data !== "failed" ? (data.draft ? C.fromDraft : data.published ? C.fromPublished : C.fromBuiltIn) : "";
  const dir = lang === "ar" ? "rtl" : "ltr";
  return (
    <section className="admin-faq-editor admin-privacy-work" aria-labelledby={`${ids}-h`}>
      <h3 id={`${ids}-h`}>{C.heading}</h3>
      <p>{C.intro}</p>
      <div className="admin-actions" role="group" aria-label={C.heading}>
        {(["en", "ar"] as Lang[]).map((l) => (
          <button key={l} type="button" className="admin-button secondary" aria-pressed={lang === l} onClick={() => { setLang(l); setNote(""); setAsk(null); }}>{C.lang[l]}</button>
        ))}
      </div>
      {data === null && <AdminState kind="loading" t={t} locale={locale} message={C.loading} />}
      {data === "failed" && <AdminState kind="error" t={t} locale={locale} message={C.failed} />}
      {data && data !== "failed" && (
        <form onSubmit={save}>
          <p className="admin-hint">{source}</p>
          {items.map((it, i) => (
            <fieldset key={i}>
              <legend>{C.q(i + 1)}</legend>
              <p>
                <label htmlFor={`${ids}-q${i}`}>
                  {C.q(i + 1)}<br />
                  <input id={`${ids}-q${i}`} type="text" maxLength={200} value={it.title} dir={dir} lang={lang} readOnly={!canEdit}
                    onChange={(e) => setItems((old) => old.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))} />
                </label>
              </p>
              <p>
                <label htmlFor={`${ids}-a${i}`}>
                  {C.a(i + 1)}<br />
                  <textarea id={`${ids}-a${i}`} rows={3} maxLength={2000} value={it.body} dir={dir} lang={lang} readOnly={!canEdit}
                    onChange={(e) => setItems((old) => old.map((x, j) => (j === i ? { ...x, body: e.target.value } : x)))} />
                </label>
              </p>
            </fieldset>
          ))}
          {canEdit && (
            <>
              <p>
                <label htmlFor={`${ids}-why`}>
                  {C.reason}<br />
                  <input id={`${ids}-why`} type="text" maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} />
                </label>
              </p>
              <p className="admin-actions">
                <button type="submit" className="admin-button" aria-disabled={busy}>{C.save}</button>
                {data.draft && <button type="button" className="admin-button secondary" aria-disabled={busy} onClick={() => void discard()}>{C.discard}</button>}
              </p>
            </>
          )}
          {canPublish && (
            <p className="admin-actions">
              {data.draft && <button type="button" className="admin-button secondary" aria-expanded={ask === "publish"} onClick={() => setAsk(ask === "publish" ? null : "publish")}>{C.publish}</button>}
              {data.published && <button type="button" className="admin-button secondary" aria-expanded={ask === "reset"} onClick={() => setAsk(ask === "reset" ? null : "reset")}>{C.reset}</button>}
            </p>
          )}
        </form>
      )}
      {canPublish && ask && (
        <ReasonConfirm
          locale={locale} saving={busy} confirmLabel={ask === "publish" ? C.publish : C.reset} savingLabel={C.saving} cancelLabel={C.cancel}
          title={ask === "publish" ? C.confirmPublish(C.lang[lang]) : C.confirmReset(C.lang[lang])}
          preview={[[C.page, `FAQ (${C.lang[lang]})`], [C.change, ask === "publish" ? C.draftToLive : C.builtInToLive]]}
          onConfirm={(why) => void go(ask, why)}
          onCancel={() => setAsk(null)}
        />
      )}
      <p className="admin-status" role="status" aria-live="polite">{note}</p>
    </section>
  );
}
