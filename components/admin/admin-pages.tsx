"use client";

// P6.1: Pages and text. Home, Contact and FAQ text with a draft, a preview in both languages and publishing.
// The rest of the site text is listed (read only): it changes only through a developer.
import { useId, useState } from "react";
import type { AdminCopy, AdminLocale } from "@/lib/admin/copy";
import { contentCopy } from "@/lib/admin/content-copy";
import { siteCopy } from "@/lib/copy";
import { AdminFaqEditor } from "./admin-faq-editor";
import { AdminContentEditor } from "./admin-content-editor";

type Tab = "home" | "contact" | "faq" | "others";
const TABS: Tab[] = ["home", "contact", "faq", "others"];

export function AdminPages({ t, locale, canEdit, canPublish, onStepUp, onSessionEnd }: {
  t: AdminCopy; locale: AdminLocale; canEdit: boolean; canPublish: boolean; onStepUp: (retry: () => void) => void; onSessionEnd: () => void;
}) {
  const C = contentCopy[locale];
  const ids = useId();
  const [tab, setTab] = useState<Tab>("home");
  return (
    <section className="admin-pages" aria-labelledby="admin-page-title">
      <div className="admin-actions" role="group" aria-label={C.tabs.home + " / " + C.tabs.contact + " / " + C.tabs.faq}>
        {TABS.map((k) => (
          <button key={k} type="button" className="admin-button secondary" aria-pressed={tab === k} id={`${ids}-${k}`} onClick={() => setTab(k)}>{C.tabs[k]}</button>
        ))}
      </div>
      <h2>{C.tabs[tab]}</h2>
      {tab === "faq" ? (
        <AdminFaqEditor t={t} locale={locale} canEdit={canEdit} canPublish={canPublish} onStepUp={onStepUp} onSessionEnd={onSessionEnd} />
      ) : tab === "others" ? (
        <div>
          <p>{C.othersIntro}</p>
          <table className="admin-table">
            <caption className="sr-only">{C.tabs.others}</caption>
            <thead><tr><th scope="col">{C.othersPage}</th><th scope="col">{C.othersTitle}</th></tr></thead>
            <tbody>
              {Object.entries(siteCopy[locale].routes).map(([slug, r]) => (
                <tr key={slug}><th scope="row"><bdi dir="ltr">/{slug}</bdi></th><td>{r.title}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <AdminContentEditor key={tab} contentKey={tab} name={C.keys[tab]} locale={locale} canEdit={canEdit} canPublish={canPublish} onStepUp={onStepUp} onSessionEnd={onSessionEnd} />
      )}
    </section>
  );
}
