"use client";

// Primary navigation uses plain <a> anchors (see components/nav-link.tsx) so
// links always navigate even if client hydration is incomplete.
// Styles only the marketing pages use. They were in app/layout.tsx, which made /docs and /admin
// download them too. Same order as before: after fonts, globals and research-landing.
import "./scroll-reveal.css";
import "./home-intro.css";
import "../app/backgrounds.css";
import "../app/anim.css";
import "../app/product-facts.css";
import "./site-footer.css";
import { HomeIntroSkip } from "./home-intro";
import { handoffUrl } from "@/lib/handoff";
import { ScrollReveal } from "./scroll-reveal";
import { MotionEffects } from "./motion-effects";
import Link from "./nav-link";
import { ContactInfo } from "./contact-info";
import { FooterInstallButton } from "./pwa-install";
import { COMMUNITIES_URL, LANGUAGES_URL, SOCIAL_LINKS } from "@/lib/footer-links";
import { UsamLogo } from "./usam-logo";
import { persistPreferences } from "@/lib/locale";
import { siteCopy, type LinkCopy } from "@/lib/copy";
import { SiteNoticeBars } from "./site-notices";
import type { PublicOverrides } from "@/lib/content/apply";
import { Fragment, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";

import { Baby, Blocks, Bot, BriefcaseBusiness, ChevronDown, Globe2, GraduationCap, Languages as LanguagesIcon, Info, Users as UsersIcon, Menu, Moon, Route, Sparkles, Sun, X } from "lucide-react";
import { ResearchLanding, GuideConnector } from "./research-landing";
import { PageContent } from "./page-content";
import { NavMenu, MobileNavSection, currentProps } from "./nav-menu";
import { MENU_UI } from "./nav-menu-data";
import { CookieConsent, CookieSettingsModal, openCookieSettings } from "./cookie-consent";
import { products, type Product, type ProductId } from "@/data/products";

type RouteKind = "home" | "info";
type Locale = "en" | "ar";

// All visible copy lives in lib/copy/en.ts and lib/copy/ar.ts (one typed shape).

const focusByPage: Record<string, ProductId[]> = { "for-individuals": ["education", "career", "freelancing"], "for-enterprises": ["freelancing", "career", "education"], government: ["education", "career", "kids"], kids: ["kids"], "for-talent": ["career", "freelancing"], trust: ["kids", "education"], pricing: ["education", "career", "freelancing", "kids"] };

function ProductLink({ product, locale, compact = false }: { product: Product; locale: Locale; compact?: boolean }) { return <a className={compact ? "product-link compact" : "product-link"} href={handoffUrl(product.id, { lang: locale })} target="_blank" rel="noreferrer">{locale === "ar" ? product.arabicCta : product.cta}</a>; }

type SectionId = "individuals" | "enterprises" | "government" | "explore" | "ecosystem";

const HOVER_QUERY = "(hover: hover) and (pointer: fine)";
function readHover(): boolean {
  return typeof window !== "undefined" && !!window.matchMedia && window.matchMedia(HOVER_QUERY).matches;
}
function subscribeHover(onChange: () => void): () => void {
  if (typeof window === "undefined" || !window.matchMedia) return () => {};
  const mq = window.matchMedia(HOVER_QUERY);
  mq.addEventListener?.("change", onChange);
  return () => mq.removeEventListener?.("change", onChange);
}

function Nav({ locale, setLocale, theme, setTheme, onGuide, currentPath }: { locale: Locale; setLocale: (value: Locale) => void; theme: "light" | "dark"; setTheme: (value: "light" | "dark") => void; onGuide: () => void; currentPath: string }) {
  const [open, setOpen] = useState(false);
  const [openMenu, setOpenMenu] = useState<string | null>(null); // desktop mega-menu
  const [mobileExpanded, setMobileExpanded] = useState<string | null>(null);
  // Enable hover-to-open only on devices with a real hover-capable pointer.
  // Server render and hydration use false, then the client value, as before.
  const hoverEnabled = useSyncExternalStore(subscribeHover, readHover, () => false);
  const t = siteCopy[locale].nav;
  const headerRef = useRef<HTMLElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  // K2: Escape closes the open menu and puts focus back on the button that opened it
  // (the arrow of the open desktop item, else the phone menu button).
  useEffect(() => {
    if (!open && !openMenu) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      // Move focus back only when it is inside the header (or on the page body), never away from other content.
      const active = document.activeElement;
      const focusInHeader = !active || active === document.body || !!headerRef.current?.contains(active);
      if (focusInHeader) {
        if (openMenu) headerRef.current?.querySelector<HTMLElement>('.nav-menu[data-open="true"] .nav-menu-chevron')?.focus();
        else menuButtonRef.current?.focus();
      }
      setOpen(false); setMobileExpanded(null); setOpenMenu(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, openMenu]);

  // Close on a tap or click outside the header (phone menu and desktop panel), and (K4) when focus
  // moves anywhere outside the open desktop item, including another top item.
  useEffect(() => {
    if (!open && !openMenu) return;
    const onDown = (e: PointerEvent) => {
      if (headerRef.current?.contains(e.target as Node)) return;
      setOpenMenu(null); setOpen(false); setMobileExpanded(null);
    };
    const onFocus = (e: FocusEvent) => {
      // R20 (PR 79 low): the phone menu closes when focus moves out of the header (Tab past its end).
      if (open && !headerRef.current?.contains(e.target as Node)) { setOpen(false); setMobileExpanded(null); }
      if (!openMenu) return;
      const current = headerRef.current?.querySelector('.nav-menu[data-open="true"]');
      if (!current?.contains(e.target as Node)) setOpenMenu(null);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("focusin", onFocus);
    return () => { document.removeEventListener("pointerdown", onDown); document.removeEventListener("focusin", onFocus); };
  }, [open, openMenu]);

  const navItems: { id: SectionId; label: string }[] = [
    { id: "individuals", label: t.individuals },
    { id: "enterprises", label: t.enterprises },
    { id: "government", label: t.government },
    { id: "explore", label: t.explore },
    { id: "ecosystem", label: t.ecosystem },
  ];
  const productsMenu = [{ id: "education", icon: GraduationCap }, { id: "career", icon: BriefcaseBusiness }, { id: "freelancing", icon: Blocks }, { id: "kids", icon: Baby }] as const;
  const closeMobile = () => { setOpen(false); setMobileExpanded(null); };

  return <><a className="skip-link" href="#main-content">{t.skipToContent}</a><header ref={headerRef} className="site-header section-shell" onMouseLeave={() => setOpenMenu(null)}><UsamLogo variant="nav" height={48} href="/" linkAs={Link} locale={locale} className="brand" priority /><nav className="desktop-nav" aria-label={t.mainNavigation}>{navItems.map((item) => <NavMenu key={item.id} section={item.id} label={item.label} locale={locale} openId={openMenu} setOpenId={setOpenMenu} hoverEnabled={hoverEnabled} currentPath={currentPath} />)}</nav><div className="nav-actions"><button className="guide-trigger" onClick={onGuide}><Sparkles size={16} />{t.ask}</button><button className="locale-button" onClick={() => setLocale(locale === "en" ? "ar" : "en")}><Globe2 size={16} /><span lang={locale === "en" ? "ar" : "en"}>{t.language}</span></button><button className="icon-button" onClick={() => setTheme(theme === "light" ? "dark" : "light")} aria-label={theme === "light" ? t.dark : t.light}>{theme === "light" ? <Moon size={17} /> : <Sun size={17} />}</button><button ref={menuButtonRef} className="menu-button" onClick={() => setOpen(!open)} aria-label={t.navigationMenu} aria-expanded={open} aria-controls="mobile-nav">{open ? <X /> : <Menu />}</button></div>{open && <nav id="mobile-nav" className="mobile-nav" aria-label={t.mobileNavigation}>{navItems.map((item) => <MobileNavSection key={item.id} section={item.id} label={item.label} locale={locale} expanded={mobileExpanded === item.id} setExpanded={setMobileExpanded} onNavigate={closeMobile} currentPath={currentPath} />)}<div className="mobile-nav-extra">{[{ label: t.kidsParents, href: "/kids", icon: Baby }, { label: t.about, href: "/about", icon: Info }, { label: t.how, href: "/how-it-works", icon: Route }].map((item) => { const Icon = item.icon; return <Link key={item.href} href={item.href} onClick={closeMobile} {...currentProps(item.href, currentPath)}><span><Icon size={17} />{item.label}</span></Link>; })}</div></nav>}</header><nav className="discovery-strip" aria-label={t.productDestinations}><div className="section-shell">{productsMenu.map(({ id, icon: Icon }) => { const product = products.find((item) => item.id === id)!; return <a href={handoffUrl(product.id, { lang: locale })} target="_blank" rel="noreferrer" key={id}><Icon size={15} /><span>{locale === "ar" ? product.arabicName : product.name}<span className="sr-only">{MENU_UI[locale].opensNewTab}</span></span></a>; })}<a href={LANGUAGES_URL} target="_blank" rel="noreferrer"><LanguagesIcon size={15} /><span>{siteCopy[locale].footer.languagesName}<span className="sr-only">{MENU_UI[locale].opensNewTab}</span></span></a><a href={COMMUNITIES_URL} target="_blank" rel="noreferrer"><UsersIcon size={15} /><span>{siteCopy[locale].footer.communitiesName}<span className="sr-only">{MENU_UI[locale].opensNewTab}</span></span></a><button onClick={onGuide}><Bot size={15} />{t.notSure}</button></div></nav></>;
}

const wordsOf = (text: string) => text.split(" ").filter(Boolean);
const wordCount = (text: string) => wordsOf(text).length;

/** Home headline: each word is its own span so the intro can reveal them one after another (app/motion-site.css). */
function HeroWords({ text, from }: { text: string; from: number }) {
  const words = wordsOf(text);
  return (
    <>
      {words.map((w, i) => (
        <Fragment key={i}>
          <span className="hero-w" style={{ "--w": from + i } as CSSProperties}>{w}</span>
          {i < words.length - 1 ? " " : null}
        </Fragment>
      ))}
    </>
  );
}

function Home({ locale, onGuide, overrides }: { locale: Locale; onGuide: () => void; overrides?: PublicOverrides }) {
  const base = siteCopy[locale].home;
  const o = overrides?.home?.[locale];
  const h = o ? { ...base, kicker: o.kicker || base.kicker, heading: { line1: o.line1 || base.heading.line1, em: o.em || base.heading.em, line3: o.line3 || base.heading.line3 }, intro: o.intro || base.intro, describe: o.describe || base.describe, seeEcosystem: o.seeEcosystem || base.seeEcosystem } : base;
  return <ResearchLanding locale={locale} onGuide={onGuide} hero={<section className="hero-reframe section-shell"><div className="hero-intro"><span className="hero-kicker"><i />{h.kicker}</span><h1><><HeroWords text={h.heading.line1} from={0} /><br /><em><HeroWords text={h.heading.em} from={wordCount(h.heading.line1)} /></em><br /><HeroWords text={h.heading.line3} from={wordCount(h.heading.line1) + wordCount(h.heading.em)} /></></h1><p>{h.intro}</p><div className="hero-actions"><button className="primary-button" onClick={onGuide}><Sparkles size={18} />{h.describe}</button><a className="quiet-button" href="#ecosystem">{h.seeEcosystem}</a></div></div><div className="hero-route-card"><div className="route-card-head"><span>{h.howYouStart}</span><b>{h.fromGoal}</b></div><div className="route-lanes">{h.steps.map((step, i) => <div key={i}><span>{String(i + 1).padStart(2, "0")}</span><strong>{step.title}</strong><p>{step.body}</p></div>)}</div></div></section>} />;
}

function InfoPage({ slug, locale, onGuide, faq, overrides }: { slug: string; locale: Locale; onGuide: () => void; faq?: FaqOverride; overrides?: PublicOverrides }) {
 const base = siteCopy[locale].routes[slug];
 if (!base) return null;
 const co = slug === "contact" ? overrides?.contact?.[locale] : undefined;
 const detail = co ? { ...base, title: co.title || base.title, intro: co.intro || base.intro } : base;
 return <main id="main-content" tabIndex={-1} className="page-experience section-shell"><section className="page-hero"><span>{detail.label}</span><h1>{detail.title}</h1><p>{detail.intro}</p></section><PageContent slug={slug} locale={locale} onGuide={onGuide} faq={faq?.[locale]} overrides={overrides} /></main>;
}

// ---- Footer, one small component per column --------------------------------

// L-U1 (owner default OD-41, owner may change): Linear-style columns.
// Product = only the products in data/products.ts; no invented feature names;
// no Docs, Downloads or Connect/social column until real targets exist.

const WIDE_QUERY = "(min-width: 769px)";
const subscribeWide = (cb: () => void) => { const m = window.matchMedia(WIDE_QUERY); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb); };
/** true above 768px (the accordion shows at 768px and below); the server renders the wide layout (every column open, no layout jump on desktop). */
function useWideFooter() {
  return useSyncExternalStore(subscribeWide, () => window.matchMedia(WIDE_QUERY).matches, () => true);
}

// At 768px and below each column is an accordion (same open/close timing as the sidebar tokens);
// from 769px up it is a plain column with a quiet title.
function FooterColumn({ id, heading, className, children }: { id: string; heading: string; className?: string; children: ReactNode }) {
  const wide = useWideFooter();
  const [open, setOpen] = useState(false);
  const expanded = wide || open;
  const cls = ["footer-col", className, wide ? "" : "is-accordion", expanded ? "is-open" : ""].filter(Boolean).join(" ");
  return <div className={cls}>
    {wide ? <span id={id}>{heading}</span> : <span className="footer-col-title"><button type="button" id={id} className="footer-col-toggle" aria-expanded={open} aria-controls={`${id}-list`} onClick={() => setOpen((v) => !v)}>{heading}<ChevronDown size={16} aria-hidden="true" /></button></span>}
    <div className="footer-col-body" {...(expanded ? {} : { inert: true })}><ul id={`${id}-list`} aria-labelledby={id}>{children}</ul></div>
  </div>;
}

function FooterLinks({ links, currentPath }: { links: LinkCopy[]; currentPath: string }) {
  return <>{links.map((l) => <li key={l.href}><Link href={l.href} {...currentProps(l.href, currentPath)}>{l.label}</Link></li>)}</>;
}

function ExternalItem({ href, children, opensNewTab }: { href: string; children: ReactNode; opensNewTab: string }) {
  return <li><a href={href} target="_blank" rel="noreferrer">{children}<span className="sr-only">{opensNewTab}</span></a></li>;
}

function FooterBrand({ tagline }: { tagline: string }) {
  return <div className="footer-brand"><UsamLogo variant="full" height={44} /><p>{tagline}</p></div>;
}

// Final columns (owner decisions F0, 2026-12-10). Not shown because no real target exists yet:
// Features (Masar, Rashid, Daleel, Azzouz, Simulations), Careers, Docs (until D1), and any channel
// other than LinkedIn, Facebook and Instagram. No "#" and no invented links.
function FooterColumns({ locale, currentPath }: { locale: Locale; currentPath: string }) {
  const { nav, footer: f } = siteCopy[locale];
  const newTab = MENU_UI[locale].opensNewTab;
  const resources: LinkCopy[] = [
    { href: "/for-individuals", label: nav.individuals }, { href: "/for-enterprises", label: nav.enterprises },
    { href: "/government", label: nav.government }, { href: "/kids", label: f.kidsParents },
    ...f.resourcesLinks,
  ];
  return <nav className="footer-columns" aria-label={f.navLabel}>
    <FooterColumn id="footer-product" heading={f.platformsHeading}>
      {products.map((product) => <ExternalItem key={product.id} href={handoffUrl(product.id, { lang: locale })} opensNewTab={newTab}>{locale === "ar" ? product.arabicName : product.name}</ExternalItem>)}
      <ExternalItem href={LANGUAGES_URL} opensNewTab={newTab}>{f.languagesName}</ExternalItem>
      <ExternalItem href={COMMUNITIES_URL} opensNewTab={newTab}>{f.communitiesName}</ExternalItem>
    </FooterColumn>
    <FooterColumn id="footer-company" heading={f.companyHeading}><FooterLinks links={f.companyLinks} currentPath={currentPath} /></FooterColumn>
    <FooterColumn id="footer-resources" heading={f.resourcesHeading}>
      <FooterLinks links={resources} currentPath={currentPath} />
      <FooterInstallButton label={f.installLabel} hint={f.installHint} />
    </FooterColumn>
    <FooterColumn id="footer-connect" heading={f.connectHeading}>
      {SOCIAL_LINKS.map((l) => <ExternalItem key={l.id} href={l.href} opensNewTab={newTab}><span lang="en">{l.label}</span></ExternalItem>)}
      <li><Link href="/contact" {...currentProps("/contact", currentPath)}>{f.contactHeading}</Link></li>
      <li className="footer-contact"><ContactInfo locale={locale} variant="footer" /></li>
    </FooterColumn>
    {/* Legal stays its own column: the seven policy pages, then the Cookie Settings button.
        "Your Privacy Choices" (same page as Privacy Requests) lives once, in Resources. */}
    <FooterColumn id="footer-legal" heading={f.legalHeading} className="footer-legal"><FooterLinks links={f.legalLinks} currentPath={currentPath} /><li><button type="button" className="footer-cookie-btn" onClick={() => openCookieSettings()}>{f.cookieSettings}</button></li></FooterColumn>
  </nav>;
}

export function Footer({ locale, currentPath }: { locale: Locale; currentPath: string }) {
  const f = siteCopy[locale].footer;
  return <footer className="site-footer section-shell"><FooterBrand tagline={f.tagline} /><FooterColumns locale={locale} currentPath={currentPath} /><small>{f.copyright}</small></footer>;
}

/** R14c: published FAQ text per language from the server (absent = the built-in text). */
export type FaqOverride = Partial<Record<Locale, { title: string; body: string }[]>>;

export function USAMSite({ kind = "home", slug, initialLocale = "en", faq, overrides }: { kind?: RouteKind; slug?: string; initialLocale?: Locale; faq?: FaqOverride; overrides?: PublicOverrides }) {
  // initialLocale comes from the usam-locale cookie on the server, so the first
  // HTML is already in the chosen language (no flash, works without JS).
  const [locale, setLocale] = useState<Locale>(initialLocale);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [ready,setReady] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  // Only persist language/theme once the user has actually chosen one. Writing
  // defaults for a visitor who never chose would (a) create storage with no
  // consent and (b) re-create the keys immediately after "Reset saved
  // preferences", so a reset would not survive a reload. A real toggle flips
  // this ref via the wrapped setters below.
  const userChose = useRef(false);
  // Narrower: only a LANGUAGE choice (or a restored saved language) may set the
  // usam-locale cookie. A theme-only choice must not.
  const localeChosen = useRef(false);
  useEffect(() => {
    // Restore the saved choice once after hydration. localStorage is not
    // available during the server render, so this must run after mount; the
    // one extra render is intended. The persistence guard (userChose + ready)
    // depends on this exact order, so it is kept as is.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    try { const language=localStorage.getItem("usam-locale"); const mode=localStorage.getItem("usam-theme"); if(language==="ar"||language==="en"){setLocale(language);userChose.current=true;localeChosen.current=true;} if(mode==="dark"||mode==="light"){setTheme(mode);userChose.current=true;} } catch {}
    setReady(true);
  }, []);
  useEffect(() => {
    // Always reflect the current locale/theme in the document (not persisted).
    document.documentElement.lang=locale; document.documentElement.dir=locale==="ar"?"rtl":"ltr"; document.documentElement.style.colorScheme=theme;
    // Persist ONLY when the user has made an explicit choice this/!prior session.
    // The guard itself lives in lib/locale.ts (persistPreferences) and is tested there.
    persistPreferences({ ready, userChose: userChose.current, localeChosen: localeChosen.current, locale, theme });
  }, [locale,theme,ready]);
  const chooseLocale = (value: Locale) => { userChose.current = true; localeChosen.current = true; setLocale(value); };
  const chooseTheme = (value: "light" | "dark") => { userChose.current = true; setTheme(value); };
  // K6: the path of the page being shown, for aria-current="page" on nav and footer links.
  const currentPath = kind === "home" ? "/" : `/${slug ?? "explore"}`;
  return <div className={`usam-app theme-${theme} locale-${locale}${theme === "dark" ? " usam-dark" : ""}`} dir={locale === "ar" ? "rtl" : "ltr"}>{kind === "home" && <HomeIntroSkip locale={locale} />}<SiteNoticeBars locale={locale} /><Nav locale={locale} setLocale={chooseLocale} theme={theme} setTheme={chooseTheme} onGuide={() => setGuideOpen(true)} currentPath={currentPath} />{kind === "home" ? <Home locale={locale} onGuide={() => setGuideOpen(true)} overrides={overrides} /> : <InfoPage slug={slug ?? "explore"} locale={locale} onGuide={() => setGuideOpen(true)} faq={faq} overrides={overrides} />}<Footer locale={locale} currentPath={currentPath} /><GuideConnector theme={theme} locale={locale} open={guideOpen} setOpen={setGuideOpen} /><CookieConsent locale={locale} /><CookieSettingsModal locale={locale} /><ScrollReveal routeKey={kind + ":" + (slug ?? "")} /><MotionEffects /></div>;
}
