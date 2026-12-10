import { products } from "@/data/products";
import { handoffUrl } from "@/lib/handoff";
import { MENU_UI } from "./nav-menu-data";
import Link from "./nav-link";

type Locale = "en" | "ar";

const t = {
  en: {
    heading: "All USAM platforms",
    newTab: "Each platform opens in a new tab.",
    help: "Need a hand?",
    guide: "Ask the USAM guide",
    contact: "Contact us",
    note: "Search and the guide match your words. They are not live AI.",
  },
  ar: {
    heading: "كل منصات يوزام",
    newTab: "تفتح كل منصة في تبويب جديد.",
    help: "تحتاج إلى مساعدة؟",
    guide: "اسأل دليل يوزام",
    contact: "تواصل معنا",
    note: "البحث والدليل يطابقان كلماتك، وليسا ذكاءً اصطناعيًا حيًا.",
  },
} as const;

/** All real products from data/products.ts (there are few), in the page language. Not ranked by the query. */
export function exploreAlternatives(locale: Locale) {
  return products.map((p) => ({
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
      <p className="explore-next-newtab"><small>{L.newTab}</small></p>
      <p className="explore-next-step">
        {L.help}{" "}
        {onGuide && <button type="button" className="text-link" onClick={onGuide}>{L.guide}</button>}{" "}
        <Link className="text-link" href="/contact">{L.contact}</Link>
      </p>
      <p className="explore-next-note"><small>{L.note}</small></p>
    </div>
  );
}
