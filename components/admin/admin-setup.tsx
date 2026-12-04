"use client";

// Set-up page body (O19-L14d). The token is read once from the URL fragment
// when the page opens, and the URL is cleaned at once. Server text is
// never shown, only our own copy. After success the person signs in at /admin.
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { dirFor, writeLocaleCookie } from "@/lib/locale";
import type { AdminLocale } from "@/lib/admin/copy";
import { setupCopy } from "@/lib/admin/staff-invite-copy";
import { UsamLogo } from "../usam-logo";

// The link always carries the token in the fragment (#token=), which never reaches
// the server or its logs. It is read once and the address bar is cleaned at once.
function takeToken(): string {
  const token = (new URLSearchParams(window.location.hash.replace(/^#/, "")).get("token") ?? "").trim();
  if (window.location.hash) window.history.replaceState(null, "", window.location.pathname);
  return token;
}

export function AdminSetup({ locale: initial }: { locale: AdminLocale }) {
  const [locale, setLocale] = useState<AdminLocale>(initial);
  const C = setupCopy[locale];
  const [pass, setPass] = useState("");
  const [again, setAgain] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const passRef = useRef<HTMLInputElement>(null);
  const tokenRef = useRef("");
  // Dev strict mode runs this twice. The 2nd read finds the hash already cleaned, so keep the first token.
  useEffect(() => { if (!tokenRef.current) tokenRef.current = takeToken(); }, []);

  const toggleLanguage = () => {
    const next: AdminLocale = locale === "en" ? "ar" : "en";
    writeLocaleCookie(next);
    setLocale(next);
    document.documentElement.lang = next;
    document.documentElement.dir = dirFor(next);
    document.title = setupCopy[next].title;
  };

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if ([...pass].length < 14) { setError(C.short); passRef.current?.focus(); return; }
    if (pass !== again) { setError(C.mismatch); return; }
    const token = tokenRef.current;
    if (!token) { setError(C.invalid); return; }
    setBusy(true);
    setError("");
    let status = 0;
    try {
      const res = await fetch("/api/v1/admin/auth/setup", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, passphrase: pass }),
      });
      status = res.status;
    } catch {
      status = 0;
    }
    setBusy(false);
    setPass("");
    setAgain("");
    if (status === 200) {
      window.history.replaceState(null, "", window.location.pathname);
      setDone(true);
      return;
    }
    setError(status === 404 ? C.invalid : status === 429 ? C.tooMany : status === 422 ? C.short : C.failed);
  };

  return (
    <div className="admin-app" dir={dirFor(locale)} lang={locale}>
      <div className="admin-main">
        <header className="admin-header">
          <UsamLogo variant="nav" height={36} className="admin-brand" priority />
          <button type="button" className="admin-link-button" onClick={toggleLanguage} lang={locale === "en" ? "ar" : "en"}>{C.language}</button>
        </header>
        <main id="main-content" className="admin-panel">
          <h1>{C.heading}</h1>
          {done ? (
            <>
              <p role="status">{C.done}</p>
              <p><Link className="admin-button" href="/admin">{C.signIn}</Link></p>
            </>
          ) : (
            <form className="admin-form" onSubmit={onSubmit} noValidate>
              <p>{C.intro}</p>
              {error && <p className="admin-error" role="alert">{error}</p>}
              <div className="admin-field">
                <label htmlFor="setup-pass">{C.passphrase}</label>
                <p id="setup-pass-hint" className="admin-hint">{C.hint}</p>
                <input id="setup-pass" name="passphrase" type="password" ref={passRef} autoComplete="new-password" value={pass}
                  aria-describedby="setup-pass-hint" required onChange={(e) => { setPass(e.target.value); setError(""); }} />
              </div>
              <div className="admin-field">
                <label htmlFor="setup-again">{C.again}</label>
                <input id="setup-again" name="again" type="password" autoComplete="new-password" value={again}
                  required onChange={(e) => { setAgain(e.target.value); setError(""); }} />
              </div>
              <button type="submit" className="admin-button" disabled={busy}>{busy ? C.busy : C.submit}</button>
            </form>
          )}
        </main>
      </div>
    </div>
  );
}
