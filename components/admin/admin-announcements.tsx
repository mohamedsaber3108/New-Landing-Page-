"use client";

// P6.2: the announcement bar. One bar, two languages, optional link, optional start and end.
import type { AdminLocale } from "@/lib/admin/copy";
import { contentCopy } from "@/lib/admin/content-copy";
import { AdminContentEditor } from "./admin-content-editor";

export function AdminAnnouncements({ locale, canEdit, canPublish, onStepUp, onSessionEnd }: {
  locale: AdminLocale; canEdit: boolean; canPublish: boolean; onStepUp: (retry: () => void) => void; onSessionEnd: () => void;
}) {
  const C = contentCopy[locale];
  return (
    <section className="admin-announcements" aria-labelledby="admin-page-title">
      <p>{C.announcementsIntro}</p>
      <h2>{C.keys.announcement}</h2>
      <AdminContentEditor contentKey="announcement" name={C.keys.announcement} locale={locale} canEdit={canEdit} canPublish={canPublish} onStepUp={onStepUp} onSessionEnd={onSessionEnd} />
    </section>
  );
}
