"use client";

// Shell for the /preview marketing pages: sticky blurred header, page, site footer.
// Theme and language use the same saved choices as the rest of the site.

import { useEffect, useRef, useState, type ReactNode } from "react";
import { MotionConfig } from "motion/react";
import { Moon, Sun } from "lucide-react";
import Link from "@/components/nav-link";
import { UsamLogo } from "@/components/usam-logo";
import { Footer } from "@/components/usam-site";
import { DocsLanguage } from "@/components/docs/docs-islands";
import { persistPreferences, type SiteLocale } from "@/lib/locale";
import { MK_UI } from "@/lib/marketing/copy";
import { MkThemeContext } from "./mk-client";

const NAV = [
  ["home", "/preview"],
  ["individuals", "/preview/individuals"],
  ["enterprises", "/preview/enterprises"],
  ["pricing", "/preview/pricing"],
  ["changelog", "/preview/changelog"],
  ["about", "/preview/about"],
  ["docs", "/docs"],
] as const;

export function MkShell({ locale, path, children }: { locale: SiteLocale; path: string; children: ReactNode }) {
  const t = MK_UI[locale];
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [ready, setReady] = useState(false);
  const chose = useRef(false);
  useEffect(() => {
    document.documentElement.classList.add("mk-js");
    try {
      const m = localStorage.getItem("usam-theme");
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (m === "dark" || m === "light") { setTheme(m); chose.current = true; }
    } catch { /* storage off */ }
    setReady(true);
  }, []);
  useEffect(() => {
    document.documentElement.style.colorScheme = theme;
    persistPreferences({ ready, userChose: chose.current, localeChosen: false, locale, theme });
  }, [theme, ready, locale]);
  return (
    // "user": Motion follows the visitor's reduced-motion setting.
    <MotionConfig reducedMotion="user">
      <div className={`usam-app mk theme-${theme} locale-${locale}${theme === "dark" ? " usam-dark" : ""}`} data-theme={theme} dir={locale === "ar" ? "rtl" : "ltr"}>
        <a className="skip-link" href="#mk-main">{t.skip}</a>
        <p className="mk-preview-bar" role="note">{t.preview}</p>
        <header className="mk-header">
          <div className="mk-wrap">
            <UsamLogo variant="nav" height={40} href="/preview" linkAs={Link} locale={locale} className="mk-logo" priority />
            <nav aria-label={locale === "ar" ? "تنقل المعاينة" : "Preview navigation"}>
              {NAV.map(([k, href]) => (
                <Link key={k} href={href} aria-current={path === href ? "page" : undefined}>{t.nav[k]}</Link>
              ))}
            </nav>
            <div className="mk-header-actions">
              <DocsLanguage current={locale} label={t.language} title={t.languageLabel} />
              <button type="button" className="mk-icon-btn" aria-label={theme === "dark" ? t.light : t.dark} onClick={() => { chose.current = true; setTheme((v) => (v === "dark" ? "light" : "dark")); }}>
                {theme === "dark" ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
              </button>
            </div>
          </div>
        </header>
        <main id="mk-main" tabIndex={-1}><MkThemeContext.Provider value={theme}>{children}</MkThemeContext.Provider></main>
        <Footer locale={locale} currentPath={path} />
      </div>
    </MotionConfig>
  );
}
