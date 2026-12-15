"use client";

// USAM PWA kit wrapper (public/pwa/install.js, public/pwa-sw.js).
//
// The page CSP is script-src 'self' 'nonce-...' 'strict-dynamic'. A script
// created by this already-trusted client code is allowed by 'strict-dynamic',
// so no nonce plumbing and no 'unsafe-inline' are needed. The kit's own banner
// and launcher are off in public/pwa/config.json: the only control is the
// footer button below, which is hidden until installing can really work.

import { useEffect, useState } from "react";
import { FLAGS, type FlagKey } from "@/lib/flags";

type PwaState = { ready?: boolean; mode?: string; installed?: boolean; nativePromptAvailable?: boolean; serviceWorker?: string; secure?: boolean };
type PwaApi = { init: (o?: object) => Promise<unknown>; getState: () => PwaState; install: () => Promise<{ outcome: string }> };

declare global {
  interface Window { USAMPWA?: PwaApi }
}

const SRC = "/pwa/install.js";
let loading: Promise<PwaApi | null> | null = null;

function loadKit(): Promise<PwaApi | null> {
  if (window.USAMPWA) return Promise.resolve(window.USAMPWA);
  loading ??= new Promise((resolve) => {
    const el = document.createElement("script");
    el.src = SRC;
    el.async = true;
    // Carry the page nonce, like every other script on the page (e2e/security-headers.spec.mjs).
    const nonce = document.querySelector<HTMLScriptElement>("script[nonce]")?.nonce;
    if (nonce) el.nonce = nonce;
    el.onload = () => resolve(window.USAMPWA ?? null);
    el.onerror = () => resolve(null);
    document.head.appendChild(el);
  });
  return loading;
}

const BLOCKED_WORKER = ["unsupported", "failed", "conflict"];
// Shown only where the kit can really help: the browser's own install prompt (native), or real manual steps
// (iOS Share, Android menu, Android Firefox, macOS Safari "Add to Dock"). Hidden for desktop Firefox and unknown
// browsers ("generic"), in-app browsers, and desktop Chrome/Edge without a prompt ("desktop").
const USEFUL_MODES = ["native", "ios", "android", "androidFirefox", "macSafari"];

export function installAvailable(state: PwaState | null): boolean {
  return !!state?.ready && !!state.secure && !state.installed && !BLOCKED_WORKER.includes(state.serviceWorker ?? "") && USEFUL_MODES.includes(state.mode ?? "");
}

/** A switch value from GET /api/v1/flags, or its built-in default when missing or not a boolean. */
export function flagValue(flags: Record<string, unknown> | undefined, key: FlagKey): boolean {
  const v = flags?.[key];
  return typeof v === "boolean" ? v : FLAGS[key].default;
}

/** Loads the kit once per page and reports whether an install control may be shown. */
export function usePwaInstall() {
  const [state, setState] = useState<PwaState | null>(null);
  useEffect(() => {
    let alive = true;
    const refresh = () => { if (alive && window.USAMPWA) setState({ ...window.USAMPWA.getState() }); };
    void loadKit().then(async (api) => {
      if (!api || !alive) return;
      try { await api.init({ autoShow: false }); } catch { return; }
      refresh();
    });
    const names = ["ready", "install-available", "installed", "install-result"].map((n) => "usam-pwa:" + n);
    names.forEach((n) => window.addEventListener(n, refresh));
    return () => { alive = false; names.forEach((n) => window.removeEventListener(n, refresh)); };
  }, []);
  // R14a: the "pwa_install" site switch. Asked only once the browser can really
  // install (most visitors never make this request); hidden until the answer, so
  // a switched-off button never flashes. A failed read uses the built-in default.
  const [switchOn, setSwitchOn] = useState<boolean | null>(null);
  const installable = installAvailable(state);
  useEffect(() => {
    if (!installable || switchOn !== null) return;
    let alive = true;
    void fetch("/api/v1/flags")
      .then((r) => (r.ok ? r.json() : null))
      .then((j: unknown) => { if (alive) setSwitchOn(flagValue((j as { data?: { flags?: Record<string, unknown> } } | null)?.data?.flags, "pwa_install")); })
      .catch(() => { if (alive) setSwitchOn(FLAGS.pwa_install.default); });
    return () => { alive = false; };
  }, [installable, switchOn]);
  const available = installable && switchOn === true;
  const install = async () => {
    await window.USAMPWA?.install();
    if (window.USAMPWA) setState({ ...window.USAMPWA.getState() });
  };
  return { available, state, install };
}

export function FooterInstallButton({ label, hint }: { label: string; hint: string }) {
  const { available, install } = usePwaInstall();
  if (!available) return null;
  return <li><button type="button" className="footer-install-btn" onClick={() => void install()} title={hint} aria-label={`${label}. ${hint}`}>{label}</button></li>;
}
