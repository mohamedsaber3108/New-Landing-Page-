import { products } from "@/data/products";
import { handoffUrl } from "@/lib/handoff";
import { MENU_UI } from "./nav-menu-data";
import Link from "./nav-link";

type Locale = "en" | "ar";

const t = {
  en: {
    heading: "Try one of these instead",
    help: "Need a hand?",
    guide: "Ask the USAM guide",
    contact: "Contact us",
    note: "Search and the guide match your words. They are not live AI.",
  },
  ar: {
    heading: "جرّب إحدى هذه الوجهات بدلًا من ذلك",
    help: "تحتاج إلى مساعدة؟",
    guide: "اسأل دليل يوزم",
    contact: "تواصل معنا",
    note: "البحث والدليل يطابقان كلماتك، وليسا ذكاءً اصطناعيًا حيًا.",
  },
} as const;

/** Up to 3 real products from data/products.ts, in the page language. */
export function exploreAlternatives(locale: Locale) {
  return products.slice(0, 3).map((p) => ({
    id: p.id,
    label: locale === "ar" ? p.arabicName : p.name,
    href: handoffUrl(p.id, { lang: locale }),
  }));
}

/** LM-NF-02: shown under the empty-state art and the role=status text when nothing matches. */
export function ExploreEmptyNext({ locale, onGuide }: { locale: Locale; onGuide?: () => void }) {
  const L = t[locale];
  return (
    <div className="explore-next">
      <p className="explore-next-title"><strong>{L.heading}</strong></p>
      <ul className="explore-alternatives">
        {exploreAlternatives(locale).map((a) => (
          <li key={a.id}>
            <a className="product-link compact" href={a.href} target="_blank" rel="noreferrer">
              {a.label}
              <span className="sr-only">{MENU_UI[locale].opensNewTab}</span>
            </a>
          </li>
        ))}
      </ul>
      <p className="explore-next-step">
        {L.help}{" "}
        {onGuide && <button type="button" className="text-link" onClick={onGuide}>{L.guide}</button>}{" "}
        <Link className="text-link" href="/contact">{L.contact}</Link>
      </p>
      <p className="explore-next-note"><small>{L.note}</small></p>
    </div>
  );
}
