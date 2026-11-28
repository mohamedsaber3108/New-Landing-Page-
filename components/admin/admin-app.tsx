"use client";

// Staff admin shell (L-A1c / L-A3a; ADMIN.md s.4-6; UX judge ADM-3/4/7).
// Uses only the existing APIs under /api/v1/admin/auth (PR #15, #20):
//   login -> (login/mfa | mfa/setup + mfa/verify) -> me / logout,
//   mfa/backup-codes behind the step-up dialog (mfa/step-up).
// The session cookie is HttpOnly; this page learns its state from auth/me.
// Screens: sign-in, MFA code, enrol (key + link, no QR), backup codes once,
// home (role + what it can do). A warning shows 2 minutes before the 30-minute
// idle end (WCAG 2.2.1) with "Stay signed in".

import { useCallback, useEffect, useRef, useState, type FormEvent, type InputHTMLAttributes, type Ref } from "react";
import { writeLocaleCookie } from "@/lib/locale";
import { ADMIN_IDLE_MS, ADMIN_WARN_BEFORE_MS, adminCopy, westernDigits, type AdminCopy, type AdminLocale } from "@/lib/admin/copy";
import type { Permission, StaffRole } from "@/lib/api/staff-permissions";
import { Modal } from "./modal";

type User = { email: string; displayName: string; role: StaffRole; permissions: Permission[] };
type Mfa = { enabled: boolean; required: boolean; setupRequired: boolean };
type Screen = "loading" | "signin" | "mfa" | "enrol" | "codes" | "home";
type ApiResult = { status: number; data: Record<string, unknown> | null; message: string | null };

async function api(path: string, method: "GET" | "POST" = "GET", body?: unknown): Promise<ApiResult> {
  try {
    const res = await fetch(`/api/v1/admin${path}`, {
      method,
      credentials: "same-origin",
      cache: "no-store",
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const json = (await res.json().catch(() => null)) as { data?: Record<string, unknown>; error?: { message?: string } } | null;
    return { status: res.status, data: json?.data ?? null, message: json?.error?.message ?? null };
  } catch {
    return { status: 0, data: null, message: null };
  }
}

/** Plain-language text for a failed call (never a raw server message for 5xx). */
function failText(t: AdminCopy, r: ApiResult, fallback: string): string {
  if (r.status === 0) return t.errors.network;
  if (r.status === 429) return t.errors.tooMany;
  if (r.status >= 500) return t.errors.unavailable;
  return fallback;
}

/** Visible label, optional hint, and an error shown as text and linked to the input. */
function Field({
  id, label, hint, error, ref, ...input
}: { id: string; label: string; hint?: string; error?: string; ref?: Ref<HTMLInputElement> } & InputHTMLAttributes<HTMLInputElement>) {
  const describedBy = [hint ? `${id}-hint` : "", error ? `${id}-error` : ""].filter(Boolean).join(" ") || undefined;
  return (
    <div className="admin-field">
      <label htmlFor={id}>{label}</label>
      {hint && <p id={`${id}-hint`} className="admin-hint">{hint}</p>}
      <input id={id} name={id} ref={ref} aria-invalid={error ? true : undefined} aria-describedby={describedBy} {...input} />
      {error && <p id={`${id}-error`} className="admin-error">{error}</p>}
    </div>
  );
}

/** One code form (MFA sign-in, enrol confirm, step-up). Paste allowed; Arabic digits accepted. */
function CodeForm({
  id, label, hint, submit, onCode, autoFocus,
}: { id: string; label: string; hint: string; submit: string; onCode: (code: string) => Promise<string | null>; autoFocus?: boolean }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  // Shown after a button press (set-up, step-up): put the keyboard here.
  useEffect(() => {
    if (autoFocus) input.current?.focus();
  }, [autoFocus]);
  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const clean = westernDigits(code).trim();
    if (!clean) {
      setError(label);
      input.current?.focus();
      return;
    }
    setBusy(true);
    const problem = await onCode(clean);
    setBusy(false);
    if (problem) {
      setError(problem);
      setCode("");
      input.current?.focus();
    }
  };
  return (
    <form className="admin-form" onSubmit={onSubmit} noValidate>
      <Field
        id={id} label={label} hint={hint} error={error} ref={input} value={code} data-autofocus={autoFocus ? "" : undefined}
        onChange={(e) => setCode(e.target.value)} autoComplete="one-time-code" inputMode="text" spellCheck={false}
        autoCapitalize="characters" maxLength={32} dir="ltr" required
      />
      <button type="submit" className="admin-button" disabled={busy}>{busy ? "…" : submit}</button>
    </form>
  );
}

function BackupCodes({ codes, t, onDone }: { codes: string[]; t: AdminCopy; onDone: () => void }) {
  const [saved, setSaved] = useState(false);
  return (
    <div className="admin-codes">
      <ol className="admin-code-list" dir="ltr" lang="en">
        {codes.map((c) => <li key={c}><code>{c}</code></li>)}
      </ol>
      <div className="admin-check">
        <input id="codes-saved" type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} />
        <label htmlFor="codes-saved">{t.enrol.saved}</label>
      </div>
      <button type="button" className="admin-button" disabled={!saved} onClick={onDone}>{t.enrol.continue}</button>
    </div>
  );
}

export function AdminApp({ locale }: { locale: AdminLocale }) {
  const t = adminCopy[locale];
  const [screen, setScreen] = useState<Screen>("loading");
  const [user, setUser] = useState<User | null>(null);
  const [mfa, setMfa] = useState<Mfa | null>(null);
  const [status, setStatus] = useState("");
  const [setup, setSetup] = useState<{ secret: string; otpauthUri: string } | null>(null);
  const [codes, setCodes] = useState<string[] | null>(null);
  const [stepUpOpen, setStepUpOpen] = useState(false);
  const [warn, setWarn] = useState(false);
  const [minutesLeft, setMinutesLeft] = useState(2);
  const lastActivity = useRef(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const signedIn = screen === "home" || screen === "enrol" || screen === "codes";

  /** Every successful call while signed in counts as activity (the server touches the session). */
  const call = useCallback(async (path: string, method: "GET" | "POST" = "GET", body?: unknown) => {
    const r = await api(path, method, body);
    if (r.status > 0 && r.status < 400) lastActivity.current = Date.now();
    return r;
  }, []);

  const loadMe = useCallback(async (): Promise<boolean> => {
    const r = await call("/auth/me");
    if (r.status !== 200 || !r.data) return false;
    setUser(r.data.user as User);
    const m = r.data.mfa as Mfa;
    setMfa(m);
    setScreen(m.setupRequired ? "enrol" : "home");
    return true;
  }, [call]);

  useEffect(() => {
    void loadMe().then((ok) => { if (!ok) setScreen("signin"); });
  }, [loadMe]);

  // Move focus to the new screen's heading (keyboard and screen reader users).
  useEffect(() => {
    if (screen !== "loading") heading.current?.focus();
  }, [screen]);

  const endSession = useCallback((message: string) => {
    setWarn(false);
    setStepUpOpen(false);
    setUser(null);
    setSetup(null);
    setCodes(null);
    setStatus(message);
    setScreen("signin");
  }, []);

  // Idle warning: 2 minutes before the server's 30-minute idle end.
  useEffect(() => {
    if (!signedIn) return;
    const tick = () => {
      const idle = Date.now() - lastActivity.current;
      if (idle >= ADMIN_IDLE_MS) endSession(t.signIn.ended);
      else if (idle >= ADMIN_IDLE_MS - ADMIN_WARN_BEFORE_MS) {
        setMinutesLeft(Math.max(1, Math.ceil((ADMIN_IDLE_MS - idle) / 60_000)));
        setWarn(true);
      }
    };
    const timer = window.setInterval(tick, 10_000);
    return () => window.clearInterval(timer);
  }, [signedIn, endSession, t]);

  const stay = async () => {
    const ok = await loadMe();
    if (ok) setWarn(false);
    else endSession(t.signIn.ended);
  };

  const signOut = async () => {
    await api("/auth/logout", "POST");
    endSession("");
  };

  const toggleLanguage = () => {
    writeLocaleCookie(locale === "en" ? "ar" : "en");
    window.location.reload();
  };

  // ---- sign-in ----
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [signInError, setSignInError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);
  const passRef = useRef<HTMLInputElement>(null);

  const onSignIn = async (event: FormEvent) => {
    event.preventDefault();
    if (!email.trim() || !pass) {
      setSignInError(t.signIn.missing);
      (email.trim() ? passRef : emailRef).current?.focus();
      return;
    }
    setBusy(true);
    setStatus(t.signIn.busy);
    const r = await call("/auth/login", "POST", { email, passphrase: pass });
    setBusy(false);
    setPass("");
    if (r.status !== 200 || !r.data) {
      const text = failText(t, r, t.signIn.bad);
      setSignInError(text);
      setStatus(text);
      passRef.current?.focus();
      return;
    }
    setSignInError(undefined);
    setStatus("");
    if (r.data.mfaRequired) setScreen("mfa");
    else await loadMe();
  };

  // ---- MFA sign-in step ----
  const onMfa = async (code: string) => {
    const r = await call("/auth/login/mfa", "POST", { code });
    if (r.status === 200) {
      await loadMe();
      return null;
    }
    return failText(t, r, t.mfa.bad);
  };

  // ---- enrol ----
  const startSetup = async () => {
    const r = await call("/auth/mfa/setup", "POST");
    if (r.status === 200 && r.data) setSetup(r.data as { secret: string; otpauthUri: string });
    else setStatus(failText(t, r, r.message ?? t.errors.generic));
  };
  const onEnrolCode = async (code: string) => {
    const r = await call("/auth/mfa/verify", "POST", { code });
    if (r.status === 200 && r.data) {
      setUser(r.data.user as User);
      setCodes(r.data.backupCodes as string[]);
      setSetup(null);
      setScreen("codes");
      return null;
    }
    return failText(t, r, t.enrol.bad);
  };

  // ---- new backup codes (sensitive: step-up first) ----
  const newCodes = async () => {
    const r = await call("/auth/mfa/backup-codes", "POST");
    if (r.status === 200 && r.data) {
      setCodes(r.data.backupCodes as string[]);
      setStatus(t.home.newCodesDone);
    } else if (r.status === 403) {
      setStepUpOpen(true);
    } else {
      setStatus(failText(t, r, r.message ?? t.errors.generic));
    }
  };
  const onStepUp = async (code: string) => {
    const r = await call("/auth/mfa/step-up", "POST", { code });
    if (r.status !== 200) return failText(t, r, t.stepUp.bad);
    setStepUpOpen(false);
    await newCodes();
    return null;
  };

  const h1 = (text: string) => <h1 ref={heading} tabIndex={-1}>{text}</h1>;

  return (
    <div className="admin-app" dir={locale === "ar" ? "rtl" : "ltr"} lang={locale}>
      <div className="admin-main">
        <header className="admin-header">
          <span className="admin-brand" lang="en">USAM</span>
          <button type="button" className="admin-link-button" onClick={toggleLanguage} lang={locale === "en" ? "ar" : "en"}>{t.language}</button>
        </header>
        <main id="main-content" className="admin-panel">
          <p className="admin-status" role="status" aria-live="polite">{status}</p>

          {screen === "loading" && <p aria-busy="true">…</p>}

          {screen === "signin" && (
            <>
              {h1(t.signIn.heading)}
              <form className="admin-form" onSubmit={onSignIn} noValidate>
                <Field id="email" label={t.signIn.email} type="email" autoComplete="username" value={email} ref={emailRef}
                  onChange={(e) => setEmail(e.target.value)} error={signInError && !email.trim() ? signInError : undefined} dir="ltr" required />
                <Field id="passphrase" label={t.signIn.passphrase} type="password" autoComplete="current-password" value={pass} ref={passRef}
                  onChange={(e) => setPass(e.target.value)} error={signInError && email.trim() ? signInError : undefined} required />
                <button type="submit" className="admin-button" disabled={busy}>{busy ? t.signIn.busy : t.signIn.submit}</button>
              </form>
            </>
          )}

          {screen === "mfa" && (
            <>
              {h1(t.mfa.heading)}
              <p>{t.mfa.intro}</p>
              <CodeForm id="mfa-code" label={t.mfa.code} hint={t.mfa.hint} submit={t.mfa.submit} onCode={onMfa} />
              <button type="button" className="admin-link-button" onClick={() => endSession("")}>{t.mfa.restart}</button>
            </>
          )}

          {screen === "enrol" && (
            <>
              {h1(t.enrol.heading)}
              <p>{t.enrol.intro}</p>
              {!setup ? (
                <button type="button" className="admin-button" onClick={startSetup}>{t.enrol.start}</button>
              ) : (
                <>
                  <dl className="admin-setup" dir="ltr">
                    <dt>{t.enrol.secretLabel}</dt>
                    <dd><code className="admin-secret">{setup.secret.replace(/(.{4})/g, "$1 ").trim()}</code></dd>
                    <dt>{t.enrol.uriLabel}</dt>
                    <dd><code className="admin-uri">{setup.otpauthUri}</code></dd>
                  </dl>
                  <p className="admin-hint">{t.enrol.noQr}</p>
                  <CodeForm id="enrol-code" label={t.enrol.code} hint={t.enrol.hint} submit={t.enrol.confirm} onCode={onEnrolCode} autoFocus />
                </>
              )}
              <button type="button" className="admin-link-button" onClick={signOut}>{t.home.signOut}</button>
            </>
          )}

          {screen === "codes" && codes && (
            <>
              {h1(t.enrol.codesHeading)}
              <p>{t.enrol.codesIntro}</p>
              <BackupCodes codes={codes} t={t} onDone={() => { setCodes(null); void loadMe(); }} />
            </>
          )}

          {screen === "home" && user && (
            <>
              {h1(t.home.heading)}
              <dl className="admin-who">
                <dt>{t.home.signedInAs}</dt>
                <dd dir="ltr">{user.email}</dd>
                <dt>{t.home.role}</dt>
                <dd>{t.roles[user.role] ?? user.role}</dd>
              </dl>
              <h2>{t.home.canDo}</h2>
              <ul className="admin-perms">
                {user.permissions.map((p) => <li key={p}>{t.permissions[p] ?? p}</li>)}
              </ul>
              {codes && (
                <section aria-labelledby="new-codes-heading">
                  <h2 id="new-codes-heading">{t.enrol.codesHeading}</h2>
                  <p>{t.enrol.codesIntro}</p>
                  <BackupCodes codes={codes} t={t} onDone={() => setCodes(null)} />
                </section>
              )}
              <p className="admin-hint">{t.home.next}</p>
              <div className="admin-actions">
                {mfa?.enabled && !codes && <button type="button" className="admin-button secondary" onClick={newCodes}>{t.home.newCodes}</button>}
                <button type="button" className="admin-button" onClick={signOut}>{t.home.signOut}</button>
              </div>
            </>
          )}
        </main>
      </div>

      <Modal open={stepUpOpen} onClose={() => setStepUpOpen(false)} labelId="step-up-heading">
        <h2 id="step-up-heading">{t.stepUp.heading}</h2>
        <p>{t.stepUp.intro}</p>
        <CodeForm id="step-up-code" label={t.stepUp.code} hint={t.mfa.hint} submit={t.stepUp.submit} onCode={onStepUp} autoFocus />
        <button type="button" className="admin-link-button" onClick={() => setStepUpOpen(false)}>{t.stepUp.cancel}</button>
      </Modal>

      <Modal open={warn} onClose={stay} labelId="timeout-heading" role="alertdialog">
        <h2 id="timeout-heading">{t.timeout.heading}</h2>
        <p>{t.timeout.body(minutesLeft)}</p>
        <div className="admin-actions">
          <button type="button" className="admin-button" onClick={stay} data-autofocus="">{t.timeout.stay}</button>
          <button type="button" className="admin-link-button" onClick={signOut}>{t.timeout.signOut}</button>
        </div>
      </Modal>
    </div>
  );
}
