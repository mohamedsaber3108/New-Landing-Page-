"use client";

// USAM PWA kit wrapper (public/pwa/install.js, public/pwa-sw.js).
//
// The page CSP is script-src 'self' 'nonce-...' 'strict-dynamic'. A script
// created by this already-trusted client code is allowed by 'strict-dynamic',
// so no nonce plumbing and no 'unsafe-inline' are needed. The kit's own banner
// and launcher are off in public/pwa/config.json: the only control is the
// footer button below, which is hidden until installing can really work.

import { useEffect, useState } from "react";

type PwaState = { ready?: boolean; installed?: boolean; nativePromptAvailable?: boolean; serviceWorker?: string; secure?: boolean };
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
    el.onload = () => resolve(window.USAMPWA ?? null);
    el.onerror = () => resolve(null);
    document.head.appendChild(el);
  });
  return loading;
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
  // Shown only on a secure page, in a browser with a worker, and not inside the installed app.
  const blocked = ["unsupported", "failed", "conflict"];
  const available = !!state?.ready && !!state.secure && !state.installed && !blocked.includes(state.serviceWorker ?? "");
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
