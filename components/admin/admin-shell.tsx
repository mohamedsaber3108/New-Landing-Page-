"use client";

// Admin shell (redesign P1): top bar, side bar (inline-start, so it is on the right in Arabic),
// one page header per screen. The side bar is a drawer under 1024px (focus trap, Esc closes,
// focus returns to the menu button). Every item is a real link, so a screen has its own address.
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode, type Ref } from "react";
import {
  Activity, FileText, Gauge, Globe, Home, Inbox, LayoutGrid, Lock, Mail, Menu, Package, Scale, Search, ShieldCheck, ToggleLeft, User, UserCog, Users, X,
} from "lucide-react";
import { adminEnvName, type AdminCopy, type AdminLocale } from "@/lib/admin/copy";
import { sectionPath, type AdminGroup, type AdminSection } from "@/lib/admin/nav";
import type { PaletteCopy } from "@/lib/admin/palette-copy";
import { shellCopy } from "@/lib/admin/shell-copy";
import { UsamLogo } from "../usam-logo";

const SECTION_ICON: Record<AdminSection, typeof Home> = {
  overview: Gauge, leads: Inbox, privacy: ShieldCheck, pages: FileText, products: Package, switches: ToggleLeft,
  policies: Scale, consent: LayoutGrid, staff: Users, roles: UserCog, health: Activity, outbox: Mail, audit: Lock, account: User,
};
const GROUP_ICON: Record<AdminGroup, typeof Home> = { home: Home, inbox: Inbox, website: Globe, legal: Scale, team: Users, system: Activity, me: User };

const DRAWER_QUERY = "(max-width: 1023px)";

export type ShellProps = {
  t: AdminCopy;
  pc: PaletteCopy;
  locale: AdminLocale;
  section: AdminSection;
  groups: { id: AdminGroup; sections: AdminSection[] }[];
  userName: string;
  roleName: string;
  headingRef: Ref<HTMLHeadingElement>;
  onNavigate: (section: AdminSection) => void;
  onToggleLanguage: () => void;
  onSignOut: () => void;
  onOpenPalette: () => void;
  /** Primary action of the screen, shown at the inline-end of the page header. */
  action?: ReactNode;
  children: ReactNode;
};

const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function AdminShell(p: ShellProps) {
  const { headingRef, action, children } = p;
  const sc = shellCopy[p.locale];
  const [drawer, setDrawer] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const sidebar = useRef<HTMLElement>(null);
  const isDrawer = () => typeof window !== "undefined" && window.matchMedia(DRAWER_QUERY).matches;

  const closeDrawer = useCallback((returnFocus: boolean) => {
    setDrawer(false);
    if (returnFocus) window.setTimeout(() => menuButton.current?.focus(), 0);
  }, []);

  // Open drawer: focus the first link, keep Tab inside the side bar, Esc closes.
  useEffect(() => {
    if (!drawer) return;
    sidebar.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus();
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); closeDrawer(true); return; }
      if (event.key !== "Tab" || !sidebar.current) return;
      const items = [...sidebar.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [drawer, closeDrawer]);

  // A wide window never keeps the drawer state.
  useEffect(() => {
    const mq = window.matchMedia(DRAWER_QUERY);
    const onChange = () => { if (!mq.matches) setDrawer(false); };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const go = (event: MouseEvent<HTMLAnchorElement>, s: AdminSection) => {
    // Let the browser handle new-tab clicks (Ctrl, Cmd, middle button, Shift).
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    p.onNavigate(s);
    if (isDrawer()) closeDrawer(false);
  };

  // Arrow keys move between side bar links.
  const onNavKey = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp" && event.key !== "Home" && event.key !== "End") return;
    const links = [...event.currentTarget.querySelectorAll<HTMLAnchorElement>("a[href]")];
    const at = links.indexOf(document.activeElement as HTMLAnchorElement);
    if (at < 0) return;
    event.preventDefault();
    const next = event.key === "Home" ? 0 : event.key === "End" ? links.length - 1 : event.key === "ArrowDown" ? Math.min(at + 1, links.length - 1) : Math.max(at - 1, 0);
    links[next].focus();
  };

  const env = p.t.env.names[adminEnvName(process.env.NODE_ENV)];
  const current = sc.sections[p.section];

  return (
    <div className="admin-shell admin-main">
      <a className="admin-skip" href="#main-content">{sc.skip}</a>
      <header className="admin-topbar">
        <button
          ref={menuButton} type="button" className="admin-icon-button admin-menu-button" aria-expanded={drawer} aria-controls="admin-sidebar"
          onClick={() => setDrawer((v) => !v)}
        >
          <Menu size={20} aria-hidden="true" />
          <span className="sr-only">{sc.menu}</span>
        </button>
        <UsamLogo variant="nav" height={32} className="admin-brand" priority />
        <p className="admin-topbar-screen" aria-hidden="true">{current.name}</p>
        <span className="admin-env-badge">{env}</span>
        <div className="admin-topbar-tools">
          <button type="button" className="admin-icon-button" aria-haspopup="dialog" aria-keyshortcuts="Control+K Meta+K" onClick={p.onOpenPalette}>
            <Search size={18} aria-hidden="true" />
            <span className="admin-topbar-label">{p.pc.open}</span>
            <kbd className="admin-kbd" dir="ltr" aria-hidden="true">Ctrl K</kbd>
          </button>
          <button type="button" className="admin-lang-button" onClick={p.onToggleLanguage} lang={p.locale === "en" ? "ar" : "en"}>
            <Globe size={16} aria-hidden="true" />
            {sc.switchTo}
          </button>
          <p className="admin-topbar-who">
            <bdi className="admin-topbar-name">{p.userName}</bdi>
            <span className="admin-topbar-role">{p.roleName}</span>
          </p>
          <button type="button" className="admin-icon-button admin-signout" onClick={p.onSignOut}>{p.t.home.signOut}</button>
        </div>
      </header>

      <div className="admin-body">
        {drawer && <div className="admin-backdrop" onClick={() => closeDrawer(true)} aria-hidden="true" />}
        <aside id="admin-sidebar" ref={sidebar} className={"admin-sidebar" + (drawer ? " is-open" : "")}>
          <div className="admin-sidebar-head">
            <span className="admin-sidebar-title">{sc.navLabel}</span>
            <button type="button" className="admin-icon-button admin-drawer-close" onClick={() => closeDrawer(true)}>
              <X size={18} aria-hidden="true" />
              <span className="sr-only">{sc.closeMenu}</span>
            </button>
          </div>
          <nav aria-label={sc.navLabel} onKeyDown={onNavKey}>
            {p.groups.map((g) => {
              const GroupIcon = GROUP_ICON[g.id];
              return (
                <div key={g.id} className="admin-nav-group" role="group" aria-labelledby={`admin-nav-${g.id}`}>
                  <p id={`admin-nav-${g.id}`} className="admin-nav-group-title"><GroupIcon size={14} aria-hidden="true" />{sc.groups[g.id]}</p>
                  <ul className="admin-nav-list" role="list">
                    {g.sections.map((s) => {
                      const Icon = SECTION_ICON[s];
                      return (
                        <li key={s}>
                          <a href={sectionPath(s)} className="admin-nav-link" aria-current={p.section === s ? "page" : undefined} onClick={(e) => go(e, s)}>
                            <Icon size={18} aria-hidden="true" />
                            <span>{sc.sections[s].name}</span>
                          </a>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}
          </nav>
        </aside>

        <main id="main-content" tabIndex={-1} className="admin-panel admin-content">
          <header className="admin-page-header">
            <div className="admin-page-header-text">
              <h1 id="admin-page-title" ref={headingRef} tabIndex={-1}>{current.name}</h1>
              <p className="admin-page-about">{current.about}</p>
            </div>
            {action && <div className="admin-page-action">{action}</div>}
          </header>
          {children}
        </main>
      </div>
    </div>
  );
}
