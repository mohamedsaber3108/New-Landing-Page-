"use client";

// Staff admin shell (L-A1c / L-A3a; ADMIN.md s.4-6; UX judge ADM-3/4/7).
// Uses only the existing APIs under /api/v1/admin/auth (PR #15, #20):
//   login -> (login/mfa | mfa/setup + mfa/verify) -> me / logout,
//   mfa/backup-codes behind the step-up dialog (mfa/step-up).
// The session cookie is HttpOnly; this page learns its state from auth/me.
// Screens: sign-in, MFA code, enrol (key + link, no QR), backup codes once,
// home (role, Overview counts from /api/v1/admin/overview, what it can do). A warning shows 2 minutes before the 30-minute
// idle end (WCAG 2.2.1) with "Stay signed in".
//
// review-023: the language switch changes state only (no reload), so one-time
// values (set-up key, backup codes) stay on screen; server text is never shown
// (only our own copy, in the page language); one dialog at a time.

import { Fragment, useCallback, useEffect, useRef, useState, type FormEvent, type InputHTMLAttributes, type Ref } from "react";
import { dirFor, writeLocaleCookie } from "@/lib/locale";
import { ADMIN_IDLE_MS, ADMIN_WARN_BEFORE_MS, adminCopy, adminEnvName, adminNavGroups, westernDigits, type AdminCopy, type AdminLocale } from "@/lib/admin/copy";
import { MAIN_ACTION_KIND, leadIdFromPathname, sectionFromPathname, sectionPath, type AdminSection } from "@/lib/admin/nav";
import { shellCopy } from "@/lib/admin/shell-copy";
import { AdminShell } from "./admin-shell";
import { AdminRoles } from "./admin-roles";
import { SelectField } from "./ui/admin-form";
import type { Permission, StaffRole } from "@/lib/api/staff-permissions";
import { AdminOverview } from "./admin-overview";
import { AdminLeads } from "./admin-leads";
import { AdminAudit } from "./admin-audit";
import { AdminConsent, AdminPrivacy } from "./admin-privacy";
import { AdminOutbox } from "./admin-outbox";
import { AdminPolicies } from "./admin-policies";
import { AdminHealth } from "./admin-health";
import { AdminFlags } from "./admin-flags";
import { AdminProducts } from "./admin-products";
import { AdminPages } from "./admin-pages";
import { AdminPlans } from "./plans/admin-plans";
import { AdminAnnouncements } from "./admin-announcements";
import { AdminFeedback } from "./admin-feedback";
import { AdminAccountPassphrase } from "./admin-account-passphrase";
import { MainAction } from "./ui/admin-main-action";
import { AdminHelp } from "./ui/admin-help";
import { AdminStaff } from "./admin-staff";
import { AdminDialog } from "./ui/admin-dialog";
import { AdminButton } from "./ui/admin-button";
import { AdminToastProvider } from "./ui/admin-toast";
import { AdminPalette } from "./admin-palette";
import { AdminTour } from "./admin-tour";
import { TOUR_KEY, ignoreMacCtrlK, sectionLabel, tourMarkSeen, tourSeen } from "@/lib/admin/palette";
import { paletteCopy } from "@/lib/admin/palette-copy";
import { UsamLogo } from "../usam-logo";
import { confirmLeave } from "@/lib/admin/unsaved";

/** Staff who closed the tour in this tab (used when the browser blocks localStorage). */
const TOUR_SEEN_THIS_TAB = new Set<string>();

type User = { email: string; displayName: string; role: StaffRole; permissions: Permission[]; language?: AdminLocale | null };
type Mfa = { enabled: boolean; required: boolean; setupRequired: boolean };
type Screen = "loading" | "signin" | "mfa" | "enrol" | "codes" | "home";
type Dialog = "step-up" | "idle" | null;
type ApiResult = { status: number; data: Record<string, unknown> | null };

async function api(path: string, method: "GET" | "POST" | "PATCH" = "GET", body?: unknown): Promise<ApiResult> {
  try {
    const res = await fetch(`/api/v1/admin${path}`, {
      method,
      credentials: "same-origin",
      cache: "no-store",
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const json = (await res.json().catch(() => null)) as { data?: Record<string, unknown> } | null;
    return { status: res.status, data: json?.data ?? null };
  } catch {
    return { status: 0, data: null };
  }
}

/** Our own words for a failed call, in the page language. */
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

/**
 * One code form (MFA sign-in, enrol confirm, step-up). Paste allowed; Arabic
 * digits accepted. `totpOnly` = 6 digits only (numeric keypad); otherwise a
 * backup code (letters) is allowed too.
 */
function CodeForm({
  id, label, hint, submit, onCode, autoFocus, totpOnly,
}: { id: string; label: string; hint: string; submit: string; onCode: (code: string) => Promise<string | null>; autoFocus?: boolean; totpOnly?: boolean }) {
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
        onChange={(e) => { setCode(e.target.value); setError(undefined); }}
        autoComplete="one-time-code" inputMode={totpOnly ? "numeric" : "text"} spellCheck={false}
        autoCapitalize={totpOnly ? "off" : "characters"} maxLength={32} dir="ltr" required
      />
      <AdminButton type="submit" disabled={busy}>{busy ? "…" : submit}</AdminButton>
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

export function AdminApp({ locale: initialLocale, initialSection = "overview" }: { locale: AdminLocale; initialSection?: AdminSection }) {
  const [locale, setLocale] = useState<AdminLocale>(initialLocale);
  // Staff area section. It is the address too (/admin/leads): a refresh, Back and Forward keep the screen.
  // Only fixed names are in the URL, never anything personal.
  const [section, setSection] = useState<AdminSection>(initialSection);
  // P1.3: /admin/leads/<id> opens one lead. Read from the address after the first paint (SSR has no window).
  const [leadId, setLeadId] = useState<number | null>(null);
  // P1.5: the main action reloads a read-only screen (a new key mounts it again).
  const [screenKey, setScreenKey] = useState(0);
  useEffect(() => {
    // The address is only readable after hydration; one extra render on a detail address.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLeadId(leadIdFromPathname(window.location.pathname));
  }, []);
  // R20 (PR 71 low): one hidden line that names the section opened from the palette.
  const [paletteNote, setPaletteNote] = useState("");
  // Appearance: follow the device, or light, or dark. Kept in this browser.
  const [theme, setTheme] = useState<"system" | "light" | "dark">("system");
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("usam-admin-theme");
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (saved === "light" || saved === "dark") setTheme(saved);
    } catch { /* storage blocked: follow the device */ }
  }, []);
  const chooseTheme = (next: "system" | "light" | "dark") => {
    setTheme(next);
    try { if (next === "system") window.localStorage.removeItem("usam-admin-theme"); else window.localStorage.setItem("usam-admin-theme", next); } catch { /* not remembered */ }
  };
  const t = adminCopy[locale];
  const pc = paletteCopy[locale];
  const sc = shellCopy[locale];
  const [screen, setScreen] = useState<Screen>("loading");
  const [user, setUser] = useState<User | null>(null);
  const [mfa, setMfa] = useState<Mfa | null>(null);
  const [status, setStatus] = useState("");
  const [setup, setSetup] = useState<{ secret: string; otpauthUri: string } | null>(null);
  const [codes, setCodes] = useState<string[] | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [minutesLeft, setMinutesLeft] = useState(2);
  const lastActivity = useRef(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const codesHeading = useRef<HTMLHeadingElement>(null);
  const signedIn = screen === "home" || screen === "enrol" || screen === "codes";

  // LM-ADM-14: command palette (Ctrl/Cmd+K, always allowed, even in a text field)
  // and the first-sign-in tour. No palette while another dialog or the reason
  // confirm step is open.
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [tourRun, setTourRun] = useState(0);
  const tourButton = useRef<HTMLButtonElement>(null);
  const onHome = screen === "home" && user !== null;
  const staffEmail = user?.email ?? "";
  useEffect(() => {
    if (!onHome) { setPaletteOpen(false); return; }
    const onKey = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.key.toLowerCase() !== "k") return;
      if (dialog !== null || document.querySelector("[data-reason-confirm]")) return;
      // R20 (PR 71 low): on a Mac, Ctrl+K in a text field deletes to the end of the line; leave it (Cmd+K still opens).
      if (ignoreMacCtrlK(event, typeof navigator === "undefined" ? "" : navigator.platform)) return;
      event.preventDefault();
      setPaletteOpen(true);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onHome, dialog]);
  useEffect(() => {
    if (dialog !== null) setPaletteOpen(false);
  }, [dialog]);
  useEffect(() => {
    if (!onHome) { setTourOpen(false); return; }
    // R20 (PR 71 low): with storage blocked, the tour shows once and is then
    // remembered for this tab (TOUR_SEEN_THIS_TAB), not shown on every visit.
    if (TOUR_SEEN_THIS_TAB.has(staffEmail)) return;
    let seen = false;
    try { seen = tourSeen(window.localStorage.getItem(TOUR_KEY), staffEmail); } catch { /* storage blocked: tab memory only */ }
    if (!seen) setTourOpen(true);
  }, [onHome, staffEmail]);
  const closeTour = () => {
    TOUR_SEEN_THIS_TAB.add(staffEmail);
    try { window.localStorage.setItem(TOUR_KEY, tourMarkSeen(window.localStorage.getItem(TOUR_KEY), staffEmail)); } catch { /* not remembered across tabs */ }
    setTourOpen(false);
    window.setTimeout(() => tourButton.current?.focus(), 0);
  };

  // Open a screen: change the address without a reload, then move focus to the new heading.
  const navigate = useCallback((next: AdminSection, replace = false, search = "", sub = "") => {
    if (!replace && !confirmLeave(document.documentElement.lang === "ar" ? "ar" : "en")) return;
    setSection(next);
    setLeadId(next === "leads" ? leadIdFromPathname(sectionPath(next) + sub) : null);
    const url = sectionPath(next) + sub;
    if (window.location.pathname.replace(/\/+$/, "") !== url || window.location.search !== search) window.history[replace ? "replaceState" : "pushState"](null, "", url + search);
    window.setTimeout(() => heading.current?.focus(), 0);
  }, []);
  // Back and Forward.
  useEffect(() => {
    const onPop = () => { setSection(sectionFromPathname(window.location.pathname) ?? "overview"); setLeadId(leadIdFromPathname(window.location.pathname)); };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  // The page language and direction follow the staff language (the first paint is the site cookie's language).
  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = dirFor(locale);
  }, [locale]);
  // The page title names the screen.
  useEffect(() => {
    document.title = sc.openedTitle(sc.sections[section].name);
  }, [section, sc]);

  /** Every successful call while signed in counts as activity (the server touches the session). */
  const call = useCallback(async (path: string, method: "GET" | "POST" | "PATCH" = "GET", body?: unknown) => {
    const r = await api(path, method, body);
    if (r.status > 0 && r.status < 400) lastActivity.current = Date.now();
    return r;
  }, []);

  const loadMe = useCallback(async (): Promise<boolean> => {
    const r = await call("/auth/me");
    if (r.status !== 200 || !r.data) return false;
    const me = r.data.user as User;
    setUser(me);
    // The language saved on the account wins over the browser's cookie, on every device.
    if (me.language === "ar" || me.language === "en") {
      setLocale(me.language);
      writeLocaleCookie(me.language);
    }
    const m = r.data.mfa as Mfa;
    setMfa(m);
    setScreen(m.setupRequired ? "enrol" : "home");
    return true;
  }, [call]);

  useEffect(() => {
    void loadMe().then((ok) => { if (!ok) setScreen("signin"); });
  }, [loadMe]);

  // review-024 #1: "no-store" does not keep /admin out of the back-forward
  // cache in every browser. When the page comes back from it (Back/Forward),
  // drop the one-time values (set-up key, backup codes) and any dialog, and ask
  // the server again who is signed in.
  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      setSetup(null);
      setCodes(null);
      setDialog(null);
      setScreen("loading");
      void loadMe().then((ok) => { if (!ok) setScreen("signin"); });
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, [loadMe]);

  // Move focus to the new screen's heading (keyboard and screen reader users).
  useEffect(() => {
    if (screen !== "loading") heading.current?.focus();
  }, [screen]);

  // New backup codes on the home screen (after step-up): focus their heading.
  useEffect(() => {
    if (screen === "home" && codes) codesHeading.current?.focus();
  }, [screen, codes]);

  const endSession = useCallback((message: string) => {
    setDialog(null);
    setUser(null);
    setSetup(null);
    setCodes(null);
    setStatus(message);
    setScreen("signin");
  }, []);

  // Idle warning: 2 minutes before the server's 30-minute idle end. It
  // replaces any other dialog (one dialog at a time).
  useEffect(() => {
    if (!signedIn) return;
    const tick = () => {
      const idle = Date.now() - lastActivity.current;
      if (idle >= ADMIN_IDLE_MS) endSession(t.signIn.ended);
      else if (idle >= ADMIN_IDLE_MS - ADMIN_WARN_BEFORE_MS) {
        setMinutesLeft(Math.max(1, Math.ceil((ADMIN_IDLE_MS - idle) / 60_000)));
        setDialog("idle");
      }
    };
    const timer = window.setInterval(tick, 10_000);
    return () => window.clearInterval(timer);
  }, [signedIn, endSession, t]);

  /** Touch the session only: the screen, ticks and focus stay as they are. */
  const stay = async () => {
    const r = await call("/auth/me");
    if (r.status === 200) setDialog(null);
    else if (r.status === 401) endSession(t.signIn.ended);
    else setStatus(failText(t, r, t.errors.generic));
  };

  const signOut = async () => {
    const r = await api("/auth/logout", "POST");
    if (r.status === 200) endSession("");
    else {
      setDialog(null);
      setStatus(failText(t, r, t.errors.signOutFailed));
    }
  };

  /** No reload: one-time values on screen (set-up key, backup codes) are kept. */
  const toggleLanguage = () => {
    const next: AdminLocale = locale === "en" ? "ar" : "en";
    writeLocaleCookie(next);
    setLocale(next);
    document.documentElement.lang = next;
    document.documentElement.dir = dirFor(next);
    document.title = adminCopy[next].title;
    // Saved on the staff account (best effort: the page already changed).
    if (user) void call("/auth/language", "PATCH", { language: next });
  };

  /** 401 on a signed-in call means the session ended. */
  const handleSignedInFailure = (r: ApiResult) => {
    if (r.status === 401) endSession(t.signIn.ended);
    else setStatus(failText(t, r, t.errors.generic));
  };

  // ---- sign-in ----
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [signInError, setSignInError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);
  const passRef = useRef<HTMLInputElement>(null);

  // A field error is said once: as the text the focused field points to
  // (aria-describedby). The live status line is for progress and notices.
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
    setStatus("");
    if (r.status !== 200 || !r.data) {
      setSignInError(failText(t, r, t.signIn.bad));
      passRef.current?.focus();
      return;
    }
    setSignInError(undefined);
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
    else handleSignedInFailure(r);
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
    // Wrong code and an ended session both answer 401 (by design): ask me.
    if (r.status === 401 && (await api("/auth/me")).status === 401) {
      endSession(t.signIn.ended);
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
      setDialog((d) => d ?? "step-up");
    } else {
      handleSignedInFailure(r);
    }
  };
  // A screen that got 403 "needs a fresh code" (staff disable) leaves its retry
  // here; after the code is accepted it runs, otherwise new backup codes are made.
  const afterStepUp = useRef<(() => void) | null>(null);
  const requestStepUp = (retry: () => void) => {
    afterStepUp.current = retry;
    setDialog((d) => d ?? "step-up");
  };
  const closeStepUp = () => {
    afterStepUp.current = null;
    setDialog(null);
  };
  const onStepUp = async (code: string) => {
    const r = await call("/auth/mfa/step-up", "POST", { code });
    if (r.status !== 200) return failText(t, r, t.stepUp.bad);
    setDialog(null);
    const again = afterStepUp.current;
    afterStepUp.current = null;
    if (again) again();
    else await newCodes();
    return null;
  };

  // A screen the role may not open (typed in the address) shows Overview, and the address says so too.
  const allowedSections = user ? adminNavGroups(user.permissions).flatMap((g) => g.sections) : [];
  const activeSection: AdminSection = user && allowedSections.includes(section) ? section : "overview";
  useEffect(() => {
    if (user && screen === "home" && activeSection !== section) navigate(activeSection, true);
  }, [user, screen, activeSection, section, navigate]);

  const h1 = (text: string) => <h1 ref={heading} tabIndex={-1}>{text}</h1>;
  // While one-time values are on screen the switch still works (no reload);
  // it is a plain button that only changes the words.
  return (
    <div className="admin-app" dir={dirFor(locale)} lang={locale} data-admin-theme={theme === "system" ? undefined : theme}>
      <AdminToastProvider locale={locale} active={user !== null}>
      {/* Outside <main>, like the toast regions: <main> keeps a single status line. */}
      <p className="sr-only" role="status" aria-live="polite" data-palette-note="">{paletteNote}</p>
      {screen === "home" && user ? (
        <AdminShell
          t={t} pc={pc} locale={locale} section={activeSection} groups={adminNavGroups(user.permissions)}
          userName={user.displayName || user.email} roleName={t.roles[user.role] ?? user.role}
          headingRef={heading} onNavigate={(s) => navigate(s)} onToggleLanguage={toggleLanguage} onSignOut={signOut} onOpenPalette={() => setPaletteOpen(true)}
          action={<><AdminHelp section={activeSection} screenName={sc.sections[activeSection].name} locale={locale} /><MainAction label={sc.mainAction[activeSection]} kind={MAIN_ACTION_KIND[activeSection]} onReload={() => setScreenKey((n) => n + 1)} /></>}
        >
          {/* Always in the tree, so screen readers hear every change. */}
          <p className="admin-status" role="status" aria-live="polite">{status}</p>
          {tourOpen && <AdminTour key={tourRun} copy={pc} autoFocus={tourRun > 0} onClose={closeTour} />}
          <Fragment key={`${activeSection}:${screenKey}`}>
          {activeSection === "audit" && user.permissions.includes("audit:view")
            ? <AdminAudit t={t} locale={locale} onSessionEnd={() => endSession(t.signIn.ended)} />
            : activeSection === "privacy" && user.permissions.includes("privacy_requests:view")
            ? <AdminPrivacy t={t} locale={locale} canAnswer={user.permissions.includes("privacy_requests:answer")} onSessionEnd={() => endSession(t.signIn.ended)} />
            : activeSection === "consent" && user.permissions.includes("consent:view")
            ? <AdminConsent t={t} onSessionEnd={() => endSession(t.signIn.ended)} />
            : activeSection === "outbox" && user.permissions.includes("outbox:view")
            ? <AdminOutbox t={t} locale={locale} canRetry={user.permissions.includes("outbox:retry")} onSessionEnd={() => endSession(t.signIn.ended)} />
            : activeSection === "policies" && user.permissions.includes("policies:view")
            ? <AdminPolicies t={t} locale={locale} canPublish={user.permissions.includes("policies:publish")} canEdit={user.permissions.includes("policies:edit-draft")} onStepUp={requestStepUp} onSessionEnd={() => endSession(t.signIn.ended)} />
            : activeSection === "pages" && user.permissions.includes("pages:view")
            ? <AdminPages t={t} locale={locale} canEdit={user.permissions.includes("pages:edit-draft")} canPublish={user.permissions.includes("pages:publish")} onStepUp={requestStepUp} onSessionEnd={() => endSession(t.signIn.ended)} />
            : activeSection === "announcements" && user.permissions.includes("pages:view")
            ? <AdminAnnouncements locale={locale} canEdit={user.permissions.includes("pages:edit-draft")} canPublish={user.permissions.includes("pages:publish")} onStepUp={requestStepUp} onSessionEnd={() => endSession(t.signIn.ended)} />
            : activeSection === "feedback" && user.permissions.includes("pages:view")
            ? <AdminFeedback locale={locale} onSessionEnd={() => endSession(t.signIn.ended)} />
            : activeSection === "health" && user.permissions.includes("health:view")
            ? <AdminHealth t={t} onSessionEnd={() => endSession(t.signIn.ended)} />
            : activeSection === "products" && user.permissions.includes("health:view")
            ? <AdminProducts locale={locale} edit={user.permissions.includes("pages:view") ? { canEdit: user.permissions.includes("pages:edit-draft"), canPublish: user.permissions.includes("pages:publish"), onStepUp: requestStepUp, onSessionEnd: () => endSession(t.signIn.ended) } : undefined} />
            : activeSection === "plans" && user.permissions.includes("pricing:view")
            ? <AdminPlans locale={locale} canEdit={user.permissions.includes("pricing:edit-draft")} canPublish={user.permissions.includes("pricing:publish")} onStepUp={requestStepUp} onSessionEnd={() => endSession(t.signIn.ended)} />
            : activeSection === "switches" && user.permissions.includes("flags:view")
            ? <AdminFlags t={t} locale={locale} canManage={user.permissions.includes("flags:manage")} canEditMessages={user.permissions.includes("pages:edit-draft")} canPublishMessages={user.permissions.includes("pages:publish")} onStepUp={requestStepUp} onSessionEnd={() => endSession(t.signIn.ended)} />
            : activeSection === "staff" && user.permissions.includes("staff:view")
            ? <AdminStaff t={t} locale={locale} canManage={user.permissions.includes("staff:manage")} onStepUp={requestStepUp} onSessionEnd={() => endSession(t.signIn.ended)} />
            : activeSection === "roles" && user.permissions.includes("staff:view")
            ? <AdminRoles t={t} locale={locale} />
            : activeSection === "leads" && user.permissions.includes("leads:view")
            ? <AdminLeads t={t} locale={locale} canUpdate={user.permissions.includes("leads:update-status")} canAssign={user.permissions.includes("leads:assign")} canExport={user.permissions.includes("leads:export")} onStepUp={requestStepUp} onSessionEnd={() => endSession(t.signIn.ended)} leadId={leadId} onOpenLead={(id) => navigate("leads", false, "", id === null ? "" : `/${id}`)} />
            : activeSection === "account"
            ? (
              <section className="admin-account" aria-label={sc.sections.account.name}>
                <p>{sc.account.intro}</p>
                <dl className="admin-who">
                  <dt>{t.home.signedInAs}</dt>
                  <dd dir="ltr">{user.email}</dd>
                  <dt>{t.home.role}</dt>
                  <dd>{t.roles[user.role] ?? user.role}</dd>
                </dl>
                <dl className="admin-who">
                  <dt>{sc.account.mfa}</dt>
                  <dd>{mfa?.enabled ? sc.account.mfaOn : sc.account.mfaOff}</dd>
                </dl>
                <SelectField id="admin-language" label={sc.account.language} value={locale} onChange={(e) => { if (e.target.value !== locale) toggleLanguage(); }}>
                  <option value="ar" lang="ar">{sc.languageNames.ar}</option>
                  <option value="en" lang="en">{sc.languageNames.en}</option>
                </SelectField>
                <SelectField id="admin-theme" label={sc.account.theme} value={theme} onChange={(e) => chooseTheme(e.target.value as "system" | "light" | "dark")}>
                  <option value="system">{sc.account.themeSystem}</option>
                  <option value="light">{sc.account.themeLight}</option>
                  <option value="dark">{sc.account.themeDark}</option>
                </SelectField>
                {codes && (
                  <section aria-labelledby="new-codes-heading">
                    <h2 id="new-codes-heading" ref={codesHeading} tabIndex={-1}>{t.enrol.codesHeading}</h2>
                    <p>{t.enrol.codesIntro}</p>
                    <BackupCodes codes={codes} t={t} onDone={() => setCodes(null)} />
                  </section>
                )}
                <AdminAccountPassphrase copy={sc.account} onSessionEnd={() => endSession(t.signIn.ended)} />
                <div className="admin-actions">
                  {mfa?.enabled && !codes && <button type="button" className="admin-button secondary" onClick={newCodes}>{t.home.newCodes}</button>}
                  <button ref={tourButton} type="button" className="admin-button secondary" onClick={() => { setTourRun((n) => n + 1); setTourOpen(true); }}>{pc.tourAgain}</button>
                  <button type="button" className="admin-button" onClick={signOut}>{t.home.signOut}</button>
                </div>
              </section>
            )
            : <AdminOverview t={t} locale={locale} onSessionEnd={() => endSession(t.signIn.ended)} onOpen={(s, q) => navigate(s, false, q)} />}
          </Fragment>
        </AdminShell>
      ) : (
      <>
      <div className="admin-envbar">
        <span>{t.env.product}</span>
        <span>{t.env.label}: {t.env.names[adminEnvName(process.env.NODE_ENV)]}</span>
      </div>
      <div className="admin-main">
        <header className="admin-header">
          <UsamLogo variant="nav" height={36} className="admin-brand" priority />
          <button type="button" className="admin-link-button" onClick={toggleLanguage} lang={locale === "en" ? "ar" : "en"}>{t.language}</button>
        </header>
        <main id="main-content" className="admin-panel">
          {/* Always in the tree, so screen readers hear every change. */}
          <p className="admin-status" role="status" aria-live="polite">{status}</p>

          {screen === "loading" && (
            <>
              <p className="admin-loading">{t.loading}</p>
              <noscript><p className="admin-error">{t.noScript}</p></noscript>
            </>
          )}

          {screen === "signin" && (
            <>
              {h1(t.signIn.heading)}
              <form className="admin-form" onSubmit={onSignIn} noValidate>
                <Field id="email" label={t.signIn.email} type="email" autoComplete="username" value={email} ref={emailRef}
                  onChange={(e) => { setEmail(e.target.value); setSignInError(undefined); }}
                  error={signInError && !email.trim() ? signInError : undefined} dir="ltr" required />
                <Field id="passphrase" label={t.signIn.passphrase} type="password" autoComplete="current-password" value={pass} ref={passRef}
                  onChange={(e) => { setPass(e.target.value); setSignInError(undefined); }}
                  error={signInError && email.trim() ? signInError : undefined} required />
                <AdminButton type="submit" disabled={busy}>{busy ? t.signIn.busy : t.signIn.submit}</AdminButton>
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
                  <dl className="admin-setup">
                    <dt>{t.enrol.secretLabel}</dt>
                    <dd><code className="admin-secret" dir="ltr" lang="en">{setup.secret.replace(/(.{4})/g, "$1 ").trim()}</code></dd>
                    <dt>{t.enrol.uriLabel}</dt>
                    <dd><code className="admin-uri" dir="ltr" lang="en">{setup.otpauthUri}</code></dd>
                  </dl>
                  <p className="admin-hint">{t.enrol.noQr}</p>
                  <CodeForm id="enrol-code" label={t.enrol.code} hint={t.enrol.hint} submit={t.enrol.confirm} onCode={onEnrolCode} autoFocus totpOnly />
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

        </main>
      </div>
      </>
      )}

      {paletteOpen && user && (
        <AdminPalette
          copy={pc} onClose={() => setPaletteOpen(false)}
          items={adminNavGroups(user.permissions).flatMap((g) => g.sections.map((s) => ({ section: s, label: sectionLabel(locale, s), group: sc.groups[g.id] })))}
          onPick={(s) => { navigate(s); setPaletteOpen(false); setPaletteNote(pc.opened(sectionLabel(locale, s))); }}
        />
      )}

      <AdminDialog open={dialog === "step-up"} onClose={closeStepUp} labelId="step-up-heading" describedById="step-up-intro">
        <h2 id="step-up-heading">{t.stepUp.heading}</h2>
        <p id="step-up-intro">{t.stepUp.intro}</p>
        <CodeForm id="step-up-code" label={t.stepUp.code} hint={t.mfa.hint} submit={t.stepUp.submit} onCode={onStepUp} autoFocus />
        <AdminButton variant="link" onClick={closeStepUp}>{t.stepUp.cancel}</AdminButton>
      </AdminDialog>

      <AdminDialog open={dialog === "idle"} onClose={stay} labelId="timeout-heading" describedById="timeout-body" role="alertdialog">
        <h2 id="timeout-heading">{t.timeout.heading}</h2>
        <p id="timeout-body">{t.timeout.body(minutesLeft)}</p>
        <div className="admin-actions">
          <AdminButton onClick={stay} data-autofocus="">{t.timeout.stay}</AdminButton>
          <AdminButton variant="link" onClick={signOut}>{t.timeout.signOut}</AdminButton>
        </div>
      </AdminDialog>
      </AdminToastProvider>
    </div>
  );
}
