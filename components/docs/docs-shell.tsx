"use client";

// Docs shell (D1): 280px sidebar, 64px top bar, article area. Same structure as
// a Linear-style docs site, with USAM's own logo, colours and copy. Under
// 768px the sidebar becomes a drawer from the start edge (left in English,
// right in Arabic). Theme uses the site's own .theme-dark tokens and the same
// saved usam-theme choice as the rest of the site.

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { Tooltip } from "@base-ui/react/tooltip";
import { FileText, LifeBuoy, Menu as MenuIcon, Moon, Search, Sun, X } from "lucide-react";
import { UsamLogo } from "@/components/usam-logo";
import { persistPreferences } from "@/lib/locale";
import { DOCS_UI } from "@/lib/docs/ui";
import type { DocsLocale, DocsTree } from "@/lib/docs/types";
import Link from "@/components/nav-link";
import { DocsIconView } from "./docs-icons";
import { DocsCopyPage } from "./docs-copy";

const NARROW = "(max-width: 768px)";
const subscribeNarrow = (cb: () => void) => {
  const m = window.matchMedia(NARROW);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};
function useNarrow() {
  return useSyncExternalStore(subscribeNarrow, () => window.matchMedia(NARROW).matches, () => false);
}

function IconButton({ label, onClick, children, className = "docs-round" }: { label: string; onClick: () => void; children: ReactNode; className?: string }) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger className={className} aria-label={label} onClick={onClick}>
        {children}
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Positioner sideOffset={6}>
          <Tooltip.Popup className="docs-tooltip">{label}</Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

function SidebarNav({ tree, currentSlug }: { tree: DocsTree; currentSlug: string | null }) {
  return (
    <div className="docs-sidebar-scroll">
      {tree.sections.map((s) => (
        <section key={s.id} className="docs-group" aria-labelledby={`docs-group-${s.id}`}>
          <h2 id={`docs-group-${s.id}`} className="docs-group-title">{s.title}</h2>
          <ul>
            {s.pages.filter((p) => !p.parent).map((p) => {
              const children = s.pages.filter((c) => c.parent === p.slug);
              const activeHere = currentSlug === p.slug || children.some((c) => c.slug === currentSlug);
              return (
                <li key={p.slug}>
                  <Link href={`/docs/${p.slug}`} className={currentSlug === p.slug ? "docs-row is-active" : "docs-row"} aria-current={currentSlug === p.slug ? "page" : undefined}>
                    <DocsIconView name={p.icon} />
                    <span>{p.title}</span>
                  </Link>
                  {children.length > 0 && (
                    <ul className={activeHere ? "docs-tree is-open" : "docs-tree"}>
                      {children.map((c) => (
                        <li key={c.slug}>
                          <Link href={`/docs/${c.slug}`} className={currentSlug === c.slug ? "docs-row docs-row-child is-active" : "docs-row docs-row-child"} aria-current={currentSlug === c.slug ? "page" : undefined}>
                            <span>{c.title}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

export function DocsShell({
  locale,
  tree,
  currentSlug,
  crumbs,
  markdown,
  children,
}: {
  locale: DocsLocale;
  tree: DocsTree;
  currentSlug: string | null;
  crumbs: { label: string; href?: string }[];
  markdown: string | null;
  children?: ReactNode;
}) {
  const t = DOCS_UI[locale];
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [ready, setReady] = useState(false);
  const userChose = useRef(false);
  const [drawer, setDrawer] = useState(false);
  const [search, setSearch] = useState(false);
  const narrow = useNarrow();
  const menuButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    // Same saved choice as the main site (components/usam-site.tsx).
    try {
      const mode = localStorage.getItem("usam-theme");
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (mode === "dark" || mode === "light") { setTheme(mode); userChose.current = true; }
    } catch { /* storage disabled */ }
    setReady(true);
  }, []);
  useEffect(() => {
    document.documentElement.style.colorScheme = theme;
    persistPreferences({ ready, userChose: userChose.current, localeChosen: false, locale, theme });
  }, [theme, ready, locale]);

  // Cmd/Ctrl+K opens search; Esc closes the drawer.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setSearch(true); }
      if (e.key === "Escape" && drawer) setDrawer(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawer]);
  const drawerOpen = narrow && drawer;
  const sidebar = useRef<HTMLElement>(null);
  // Opening the drawer moves focus into it; the rest of the page is inert while it is open.
  const wasOpen = useRef(false);
  useEffect(() => {
    if (drawerOpen) sidebar.current?.querySelector<HTMLElement>("button, a")?.focus();
    // Closing returns focus to the menu button, after the page is no longer inert.
    else if (wasOpen.current) menuButton.current?.focus();
    wasOpen.current = drawerOpen;
  }, [drawerOpen]);

  const toggleTheme = () => { userChose.current = true; setTheme((v) => (v === "dark" ? "light" : "dark")); };
  const searchButton = (
    <IconButton label={t.search} onClick={() => setSearch(true)}>
      <Search size={16} aria-hidden="true" />
    </IconButton>
  );

  return (
    <Tooltip.Provider delay={400}>
      <div className={`usam-app docs-app theme-${theme} locale-${locale}${theme === "dark" ? " usam-dark" : ""}`} dir={locale === "ar" ? "rtl" : "ltr"}>
        <a className="skip-link" href="#docs-content">{t.skip}</a>
        <aside
          ref={sidebar}
          id="docs-sidebar"
          className={drawerOpen ? "docs-sidebar is-open" : "docs-sidebar"}
          aria-label={t.docsNav}
          {...(narrow && !drawer ? { inert: true } : {})}
          {...(drawerOpen ? { role: "dialog", "aria-modal": true } : {})}
        >
          <div className="docs-sidebar-head">
            <UsamLogo variant="nav" height={28} href="/" locale={locale} className="docs-logo" />
            <span className="docs-divider" aria-hidden="true" />
            <Link href="/docs" className="docs-wordmark">{t.docs}</Link>
            {narrow ? (
              <IconButton label={t.closeMenu} onClick={() => setDrawer(false)}>
                <X size={16} aria-hidden="true" />
              </IconButton>
            ) : searchButton}
          </div>
          <SidebarNav tree={tree} currentSlug={currentSlug} />
          {/* Fixed bottom block. Only real destinations: Developers and Learn have none yet (TODO, hidden). */}
          <ul className="docs-sidebar-foot">
            <li><Link href="/docs" className="docs-row" aria-current={currentSlug === null ? "page" : undefined}><FileText size={16} aria-hidden="true" /><span>{t.docs}</span></Link></li>
            <li><Link href="/contact" className="docs-row"><LifeBuoy size={16} aria-hidden="true" /><span>{t.contactSupport}</span></Link></li>
          </ul>
        </aside>
        {drawerOpen && <div className="docs-backdrop" onClick={() => setDrawer(false)} aria-hidden="true" />}
        <div className="docs-main" {...(drawerOpen ? { inert: true } : {})}>
          <header className="docs-topbar">
            <div className="docs-topbar-start">
              {narrow && (
                <button ref={menuButton} type="button" className="docs-round" aria-label={t.openMenu} aria-expanded={drawer} aria-controls="docs-sidebar" onClick={() => setDrawer(true)}>
                  <MenuIcon size={16} aria-hidden="true" />
                </button>
              )}
              <nav aria-label={t.breadcrumb} className="docs-crumbs">
                <ol>
                  {crumbs.map((c, i) => (
                    <li key={i}>
                      {i === crumbs.length - 1 ? <span aria-current="page">{c.label}</span> : c.href ? <Link href={c.href}>{c.label}</Link> : <span>{c.label}</span>}
                    </li>
                  ))}
                </ol>
              </nav>
            </div>
            <div className="docs-topbar-end">
              {narrow && searchButton}
              <IconButton label={t.toggleTheme} onClick={toggleTheme}>
                {theme === "dark" ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
              </IconButton>
              {markdown && <DocsCopyPage markdown={markdown} labels={t} />}
              {/* Sign up: hidden until the owner gives the real sign-up URL (TODO). */}
            </div>
          </header>
          <main id="docs-content" tabIndex={-1} className="docs-content">{children}</main>
        </div>
        <Dialog.Root open={search} onOpenChange={setSearch}>
          <Dialog.Portal>
            <Dialog.Backdrop className="docs-dialog-backdrop" />
            <Dialog.Popup className={`docs-dialog theme-${theme}`} dir={locale === "ar" ? "rtl" : "ltr"}>
              <Dialog.Title className="sr-only">{t.search}</Dialog.Title>
              <div className="docs-search-input">
                <Search size={18} aria-hidden="true" />
                <input type="search" placeholder={t.searchPlaceholder} aria-label={t.searchPlaceholder} />
                <Dialog.Close className="docs-round" aria-label={t.close}><X size={16} aria-hidden="true" /></Dialog.Close>
              </div>
              {/* D4 adds the index and results. Until then the dialog says so plainly. */}
              <p className="docs-search-empty">{t.searchNotReady}</p>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      </div>
    </Tooltip.Provider>
  );
}
