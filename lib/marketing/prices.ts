// The six USAM products and the page where each one shows its own plans.
// usamif.com shows no plan names, prices or currencies. The visitor opens the
// product's own pricing page, where the plans are shown and chosen.

export type ProductPricing = {
  id: "education" | "career" | "freelancing" | "kids" | "languages" | "communities";
  name: { en: string; ar: string };
  /** The product's own pricing page. */
  url: string;
  /** One line on what the product is for. */
  blurb: { en: string; ar: string };
  /** Three short feature tags. */
  tags: { en: [string, string, string]; ar: [string, string, string] };
};

export const PRODUCT_PRICING: ProductPricing[] = [
  {
    id: "education", name: { en: "USAM Education", ar: "يوزام للتعليم" }, url: "https://edu.usamif.com/pricing",
    blurb: { en: "Practical courses, AI feedback and learning paths built around real progress.", ar: "دورات عملية وتغذية راجعة بالذكاء الاصطناعي ومسارات تعلم مبنية حول تقدّم حقيقي." },
    tags: { en: ["Courses", "Simulations", "Certificates"], ar: ["الدورات", "المحاكاة", "الشهادات"] },
  },
  {
    id: "career", name: { en: "USAM Career", ar: "يوزام للمسار المهني" }, url: "https://jobs.usamif.com/pricing",
    blurb: { en: "Discover opportunities, strengthen your CV and prepare for interviews.", ar: "اكتشف الفرص، وطوّر سيرتك الذاتية، واستعد لمقابلاتك." },
    tags: { en: ["Jobs", "CV", "Interview practice"], ar: ["الوظائف", "السيرة الذاتية", "تدريب المقابلات"] },
  },
  {
    id: "freelancing", name: { en: "USAM Freelancing", ar: "يوزام للعمل الحر" }, url: "https://freelancing-platform.usamif.com/pricing",
    blurb: { en: "Find the right talent, service, team or expert for the outcome you need.", ar: "اعثر على الموهبة أو الخدمة أو الفريق أو الخبير المناسب للنتيجة التي تريدها." },
    tags: { en: ["Talent", "Services", "Teams"], ar: ["المواهب", "الخدمات", "الفرق"] },
  },
  {
    id: "kids", name: { en: "USAM Kids", ar: "يوزام للأطفال" }, url: "https://kids.usamif.com/pricing",
    blurb: { en: "Missions, stories, coding and English for ages 7 to 15.", ar: "مهام وقصص وبرمجة وإنجليزية للأعمار من 7 إلى 15 سنة." },
    tags: { en: ["Missions", "Coding", "English"], ar: ["المهام", "البرمجة", "الإنجليزية"] },
  },
  {
    id: "languages", name: { en: "USAM Languages", ar: "يوزام للغات" }, url: "https://languages.usamif.com/#pricing",
    blurb: { en: "Speak from the first week, trained on real situations.", ar: "تحدّث من الأسبوع الأول، بتدريب على مواقف حقيقية." },
    tags: { en: ["Real situations", "Speaking from week one", "Individuals and teams"], ar: ["مواقف حقيقية", "تحدّث من الأسبوع الأول", "أفراد وفرق"] },
  },
  {
    id: "communities", name: { en: "USAM Communities", ar: "يوزام للمجتمعات" }, url: "https://communities.usamif.com/pricing",
    blurb: { en: "Four rooms and one professional identity that travels with you.", ar: "أربع غرف وهوية مهنية واحدة تنتقل معك." },
    tags: { en: ["Four rooms", "One identity", "Peers and employers"], ar: ["أربع غرف", "هوية واحدة", "زملاء وأصحاب عمل"] },
  },
];
