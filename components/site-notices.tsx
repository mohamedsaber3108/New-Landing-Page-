"use client";

// P6: the announcement bar and the maintenance message at the top of every public page,
// and the contact-form switch. Read from GET /api/v1/site-notices (cached 60 s).
// A failed read shows nothing and keeps the contact form open.
import { useEffect, useState } from "react";
import type { SiteNotices } from "@/lib/content/notices";

type Locale = "en" | "ar";
let cache: Promise<SiteNotices | null> | null = null;

function load(): Promise<SiteNotices | null> {
  cache ??= fetch("/api/v1/site-notices", { credentials: "omit" })
    .then((r) => (r.ok ? (r.json() as Promise<{ data?: SiteNotices } | null>) : null))
    .then((j) => j?.data ?? null)
    .catch(() => null);
  return cache;
}

export function useSiteNotices(): SiteNotices | null {
  const [notices, setNotices] = useState<SiteNotices | null>(null);
  useEffect(() => {
    let alive = true;
    void load().then((n) => { if (alive) setNotices(n); });
    return () => { alive = false; };
  }, []);
  return notices;
}

export function SiteNoticeBars({ locale }: { locale: Locale }) {
  const n = useSiteNotices();
  const a = n?.announcement?.[locale];
  const m = n?.maintenance?.[locale];
  if (!a && !m) return null;
  const ar = locale === "ar";
  return (
    <div className="site-notices" role="region" aria-label={ar ? "إشعارات الموقع" : "Site notices"}>
      {m && <p className="site-notice site-notice-maintenance">{m}</p>}
      {a && (
        <p className="site-notice site-notice-announcement">
          {a.text}
          {a.linkUrl && a.linkLabel ? <> <a href={a.linkUrl} {...(a.linkUrl.startsWith("/") ? {} : { target: "_blank", rel: "noopener noreferrer" })}>{a.linkLabel}</a></> : null}
        </p>
      )}
    </div>
  );
}
