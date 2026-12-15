// Published packages and prices of each USAM product, copied exactly as written on
// the product's own pricing page (read 2026-12-15). Never invented: a product that
// publishes no prices gets only a link to its pricing page. Recheck these pages
// before every release; the product site is the source of truth.

export type PublishedPlan = { name: string; price: string; period?: string; note?: string };

export type ProductPricing = {
  id: "education" | "career" | "freelancing" | "kids" | "languages" | "communities";
  name: { en: string; ar: string };
  /** The product's own pricing page. */
  url: string;
  /** Language the plans are written in on the product site (shown with that lang attribute). */
  lang?: "en" | "ar";
  /** Exactly as written on the product page; empty when the product publishes no prices. */
  plans: PublishedPlan[];
  /** Optional second billing period, exactly as written. */
  yearly?: PublishedPlan[];
};

export const PRODUCT_PRICING: ProductPricing[] = [
  { id: "education", name: { en: "USAM Education", ar: "يوزام للتعليم" }, url: "https://edu.usamif.com/pricing", plans: [] },
  { id: "career", name: { en: "USAM Career", ar: "يوزام للمسار المهني" }, url: "https://jobs.usamif.com/pricing", plans: [] },
  {
    id: "freelancing", name: { en: "USAM Freelancing", ar: "يوزام للعمل الحر" }, url: "https://freelancing-platform.usamif.com/pricing", lang: "en",
    plans: [
      { name: "Individual", price: "Free", period: "to start", note: "5% platform fee on completed work" },
      { name: "Business", price: "$249", period: "per month", note: "3% platform fee on completed work" },
      { name: "Enterprise", price: "Custom", period: "annual" },
    ],
  },
  { id: "kids", name: { en: "USAM Kids", ar: "يوزام للأطفال" }, url: "https://kids.usamif.com/pricing", plans: [] },
  {
    id: "languages", name: { en: "USAM Languages", ar: "يوزام للغات" }, url: "https://languages.usamif.com/#pricing", lang: "ar",
    plans: [
      { name: "أساسي", price: "300", period: "جنيه / شهر" },
      { name: "بلاس", price: "450", period: "جنيه / شهر" },
      { name: "مجموعات", price: "عرض سعر بعد فهم الاحتياج" },
    ],
    yearly: [
      { name: "أساسي", price: "3000", period: "جنيه / سنة", note: "ما يعادل 250 جنيه شهريًا، تُدفع سنويًا · شهران توفير" },
      { name: "بلاس", price: "4500", period: "جنيه / سنة", note: "ما يعادل 375 جنيه شهريًا، تُدفع سنويًا · شهران توفير" },
    ],
  },
  {
    id: "communities", name: { en: "USAM Communities", ar: "يوزام للمجتمعات" }, url: "https://communities.usamif.com/pricing", lang: "ar",
    plans: [
      { name: "مجاني", price: "٠ ج.م.", period: "دائمًا" },
      { name: "بلس", price: "١٤٩ ج.م.", period: "/ شهر" },
      { name: "برو", price: "٣٤٩ ج.م.", period: "/ شهر" },
      { name: "المؤسسات", price: "١٬٤٩٩ ج.م.", period: "/ شهر" },
    ],
    yearly: [
      { name: "بلس", price: "١٬٤٩٠ ج.م.", period: "/ سنة", note: "توفر ٢٩٨ ج.م. سنويًا" },
      { name: "برو", price: "٣٬٤٩٠ ج.م.", period: "/ سنة", note: "توفر ٦٩٨ ج.م. سنويًا" },
      { name: "المؤسسات", price: "١٤٬٩٩٠ ج.م.", period: "/ سنة", note: "توفر ٢٬٩٩٨ ج.م. سنويًا" },
    ],
  },
];
