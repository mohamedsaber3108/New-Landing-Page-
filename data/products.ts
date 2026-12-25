export type ProductId = "education" | "career" | "freelancing" | "kids" | "languages" | "communities";
export type AccountNeed = "required" | "not_required" | "unknown";

export type Product = {
  id: ProductId;
  name: string;
  arabicName: string;
  eyebrow: string;
  title: string;
  description: string;
  domain: string;
  cta: string;
  tone: string;
  /** The named guide inside the product. Absent when Docs names none. */
  agent?: string;
  features: string[];
  arabicTitle: string;
  arabicDescription: string;
  arabicCta: string;
  arabicFeatures: string[];
  /** LM-NF-19: the task this product serves, one line, taken from description and features. */
  task: string;
  arabicTask: string;
  /** "unknown" until a repo fact says otherwise. The card then says "check inside the product". */
  account: AccountNeed;
  /** A real page on this product's own host, or null. Null shows "check inside the product". Never a price. */
  pricingUrl: string | null;
  /** ISO date (YYYY-MM-DD) the fields above were last checked against USAM records in this repo
   * (not a product review). Update it whenever the facts are checked again. */
  reviewedAt: string;
};

export const products: Product[] = [
  {
    id: "education",
    name: "USAM Education",
    arabicName: "يوزام للتعليم",
    eyebrow: "LEARN",
    title: "Learn by doing.",
    description: "Practical courses, AI feedback, simulations, and learning paths built around real progress.",
    domain: "https://edu.usamif.com",
    cta: "Explore Education",
    tone: "mint",
    agent: "Masar",
    features: ["Courses", "Practice", "Simulations", "Learning paths", "Certificates"],
    arabicTitle: "تعلّم بالممارسة.",
    arabicDescription: "دورات عملية، وتغذية راجعة بالذكاء الاصطناعي، ومحاكاة، ومسارات تعلم مبنية حول تقدّم حقيقي.",
    arabicCta: "استكشف التعليم",
    arabicFeatures: ["الدورات", "الممارسة", "المحاكاة", "مسارات التعلم", "الشهادات"],
    // LM-NF-19 source: task from description and features above. account and pricingUrl are unknown:
    // docs/PLATFORM-LEGAL-LINKS.md verifies only the home page, and the /pricing path in lib/packages.ts is
    // "default taken", not confirmed by the product site.
    task: "Learn practical skills with courses, practice and simulations.",
    arabicTask: "تعلّم مهارات عملية عبر الدورات والممارسة والمحاكاة.",
    account: "unknown",
    pricingUrl: null,
    reviewedAt: "2026-12-04",
  },
  {
    id: "career",
    name: "USAM Career",
    arabicName: "يوزام للمسار المهني",
    eyebrow: "GROW",
    title: "Find opportunities. Become ready for them.",
    description: "Discover opportunities, strengthen your CV, and prepare your skills and interviews with direction.",
    domain: "https://jobs.usamif.com",
    cta: "Explore Career",
    tone: "sky",
    agent: "Rasheed",
    features: ["Jobs", "Career graph", "CV", "Interview practice", "Salary"],
    arabicTitle: "اعثر على الفرص واستعدّ لها.",
    arabicDescription: "اكتشف الفرص، وطوّر سيرتك الذاتية، واستعد بمهاراتك ومقابلاتك بخطوات واضحة.",
    arabicCta: "استكشف المسار المهني",
    arabicFeatures: ["الوظائف", "خريطة الكارير", "السيرة الذاتية", "تدريب المقابلات", "الرواتب"],
    // LM-NF-19 source: task from description and features above. account and pricingUrl unknown (see education).
    task: "Find opportunities and get your CV and interviews ready.",
    arabicTask: "اعثر على الفرص وجهّز سيرتك الذاتية ومقابلاتك.",
    account: "unknown",
    pricingUrl: null,
    reviewedAt: "2026-12-04",
  },
  {
    id: "freelancing",
    name: "USAM Freelancing",
    arabicName: "يوزام للعمل الحر",
    eyebrow: "EARN",
    title: "Turn a goal into work that gets done.",
    description: "Find the right talent, service, team, or expert for the outcome you need to reach.",
    domain: "https://freelancing-platform.usamif.com",
    cta: "Explore Freelancing",
    tone: "amber",
    agent: "Daleel",
    features: ["Talent", "Services", "Solutions", "Teams", "Experts"],
    arabicTitle: "حوّل هدفك إلى عمل يُنجَز.",
    arabicDescription: "اعثر على الموهبة أو الخدمة أو الفريق أو الخبير المناسب للنتيجة التي تريد الوصول إليها.",
    arabicCta: "استكشف العمل الحر",
    arabicFeatures: ["المواهب", "الخدمات", "الحلول", "الفرق", "الخبراء"],
    // LM-NF-19 source: task from description and features above. account and pricingUrl unknown (see education).
    task: "Find the talent, service, team or expert for a result you need.",
    arabicTask: "اعثر على الموهبة أو الخدمة أو الفريق أو الخبير لنتيجة تحتاجها.",
    account: "unknown",
    pricingUrl: null,
    reviewedAt: "2026-12-04",
  },
  {
    id: "kids",
    name: "USAM Kids",
    arabicName: "يوزام للأطفال",
    eyebrow: "DISCOVER",
    title: "A learning universe for curious young minds.",
    description: "Missions, stories, coding, English, projects, and creative exploration for ages 7–15.",
    domain: "https://kids.usamif.com",
    cta: "Explore Kids",
    tone: "coral",
    agent: "Azouz",
    features: ["Missions", "Coding", "English", "Projects", "Characters"],
    arabicTitle: "عالم تعلّم للعقول الفضولية.",
    arabicDescription: "مهام وقصص وبرمجة وإنجليزية ومشروعات واستكشاف إبداعي للأعمار من 7 إلى 15 سنة.",
    arabicCta: "استكشف الأطفال",
    arabicFeatures: ["المهام", "البرمجة", "الإنجليزية", "المشروعات", "الشخصيات"],
    // LM-NF-19 source: task and ages from description above. account and pricingUrl unknown (see education).
    task: "Explore missions, stories, coding and English at ages 7–15.",
    arabicTask: "استكشف المهام والقصص والبرمجة والإنجليزية للأعمار من 7 إلى 15 سنة.",
    account: "unknown",
    pricingUrl: null,
    reviewedAt: "2026-12-04",
  },
  {
    id: "languages",
    name: "USAM Languages",
    arabicName: "يوزام للغات",
    eyebrow: "SPEAK",
    title: "Speak from the first week.",
    description: "An Arabic-first language platform built on real situations, with speaking from the first week.",
    domain: "https://languages.usamif.com",
    cta: "Explore Languages",
    tone: "violet",
    features: ["Real situations", "Speaking", "Feedback", "Placement by level", "Teams"],
    arabicTitle: "تحدّث من الأسبوع الأول.",
    arabicDescription: "منصة لغات تبدأ بالعربية ومبنية على مواقف حقيقية، تتحدث فيها من الأسبوع الأول.",
    arabicCta: "استكشف اللغات",
    arabicFeatures: ["مواقف حقيقية", "التحدث", "الملاحظات", "بداية حسب مستواك", "الفرق"],
    // Source: content/docs/*/languages/*.mdx.
    task: "Learn a language through real situations, and speak early.",
    arabicTask: "تعلّم لغة عبر مواقف حقيقية، وتحدّث مبكرًا.",
    account: "unknown",
    pricingUrl: null,
    reviewedAt: "2026-12-24",
  },
  {
    id: "communities",
    name: "USAM Communities",
    arabicName: "يوزام للمجتمعات",
    eyebrow: "CONNECT",
    title: "One professional identity, in every room.",
    description: "Peers, employers and clients in one place: four rooms and one professional identity that goes with you.",
    domain: "https://communities.usamif.com",
    cta: "Explore Communities",
    tone: "teal",
    features: ["Four rooms", "Professional identity", "Peers", "Employers", "Clients"],
    arabicTitle: "هوية مهنية واحدة، في كل غرفة.",
    arabicDescription: "زملاء وأصحاب عمل وعملاء في مكان واحد: أربع غرف وهوية مهنية واحدة تنتقل معك.",
    arabicCta: "استكشف المجتمعات",
    arabicFeatures: ["أربع غرف", "الهوية المهنية", "الزملاء", "أصحاب العمل", "العملاء"],
    // Source: content/docs/*/communities/*.mdx.
    task: "Meet peers, employers and clients with one professional identity.",
    arabicTask: "تعرّف على زملاء وأصحاب عمل وعملاء بهوية مهنية واحدة.",
    account: "unknown",
    pricingUrl: null,
    reviewedAt: "2026-12-24",
  },
];

export const trustedDomain = (url: string) => {
  const allowed = products.map((product) => new URL(product.domain).hostname);
  try {
    return allowed.includes(new URL(url).hostname) ? url : "/";
  } catch {
    return "/";
  }
};

export const routes: Record<string, { title: string; label: string; intro: string }> = {
  about: { title: "From a first skill to paid work.", label: "ABOUT USAM", intro: "USAM is an ecosystem of six products that turns learning into skills, jobs and income." },
  ecosystem: { title: "Six products. One connected ecosystem.", label: "THE ECOSYSTEM", intro: "Each product has a distinct purpose. Together, they create more ways to move forward." },
  explore: { title: "Explore by goal, not by platform.", label: "EXPLORE", intro: "Start with the outcome you want. USAM helps identify the right place to continue." },
  "how-it-works": { title: "Your goal is the starting point.", label: "HOW USAM WORKS", intro: "You choose a goal, learn in short cards, practise in simulations, make a project, and take it to work." },
  "for-individuals": { title: "Your next step starts here.", label: "FOR INDIVIDUALS", intro: "Build skills, prepare your career, find opportunities, and grow through real work." },
  "for-enterprises": { title: "Find people, capability, and progress.", label: "FOR ENTERPRISES", intro: "Explore the relevant USAM path for hiring, talent, projects, or workforce learning." },
  government: { title: "Explore the right USAM pathway for your institution.", label: "FOR GOVERNMENT", intro: "Discover available ecosystem pathways for learning, talent, innovation, and youth-focused programs. Some capabilities depend on a direct partnership scope." },
  "for-talent": { title: "Turn your expertise into momentum.", label: "FOR TALENT", intro: "See how a project runs, how payment is protected, and what to show a client." },
  kids: { title: "Your child makes something. You see how.", label: "KIDS & PARENTS", intro: "Five worlds for ages 7 to 15. Every mission ends with something your child made." },
  pricing: { title: "Plans across USAM.", label: "PRICING", intro: "Each USAM product has its own plans. Open a product to see its plans and pricing." },
  tools: { title: "Free tools for your next step.", label: "FREE TOOLS", intro: "Small tasks and checks you can finish without an account." },
  start: { title: "Find your next path.", label: "GOAL FINDER", intro: "Seven short answers produce a path from fixed rules." },
  try: { title: "Finish one small task.", label: "TRY A TASK", intro: "Five cards show the method before sign-up." },
  "offer-check": { title: "Check a job offer.", label: "SAFETY CHECK", intro: "Find signs that deserve a closer look." },
  "price-my-work": { title: "Price my work.", label: "FREE TOOL", intro: "See a clear hourly floor from your own numbers." },
  "finish-date": { title: "When will I finish?", label: "FREE TOOL", intro: "Turn hours into a finish date and a weekly plan." },
  templates: { title: "Free templates.", label: "FREE TOOLS", intro: "Download simple files for work and planning." },
  "job-or-independent": { title: "Job or independent work?", label: "FREE TOOL", intro: "Compare the two paths without made-up income numbers." },

  contact: { title: "Start a conversation with USAM.", label: "CONTACT", intro: "For general questions, partnerships, or business needs, tell us what you are looking to achieve." },
  trust: { title: "Built with clear boundaries and care.", label: "TRUST CENTER", intro: "What each product does to protect you, what AI does here, and how to stay safe." },
  faq: { title: "Useful answers, without the jargon.", label: "FAQ", intro: "Questions about the ecosystem, products, AI guides, accounts, and where to start." },
  guide: { title: "Tell USAM what you want to achieve.", label: "USAM GUIDE", intro: "Choose a starting point or write your goal. The guide matches your words to one of the six products." },
  legal: { title: "USAM Legal Center.", label: "LEGAL CENTER", intro: "Every policy for the USAM Master website in one place, with its scope and last-updated date. Platform-specific terms live on each platform." },
  privacy: { title: "Privacy Policy.", label: "LEGAL", intro: "How the USAM Master website handles your information." },
  terms: { title: "Terms of Use.", label: "LEGAL", intro: "The rules for using the USAM Master website. Buying and accounts happen on the platforms." },
  cookies: { title: "Cookie Policy & Settings.", label: "LEGAL", intro: "The browser storage this website uses, and controls to review or change it." },
  refunds: { title: "Refund & Cancellation Policy.", label: "LEGAL", intro: "Where purchases happen and how refunds and cancellations are handled on the platforms." },
  payments: { title: "Payment Security & Currency.", label: "LEGAL", intro: "How and where payment happens, and how currency and prices are shown." },
  "ai-use": { title: "AI & Data Use.", label: "LEGAL", intro: "What the Ask USAM guide does with what you type, and how platform AI is disclosed." },
  "privacy-requests": { title: "Privacy Requests & Contact.", label: "LEGAL", intro: "Exercise your data rights for information this website holds, with identity verification." },
  status: { title: "Product availability.", label: "STATUS", intro: "Each USAM product maintains its own service and application experience." },
  sitemap: { title: "Sitemap.", label: "SITEMAP", intro: "A human-readable directory of every page on the USAM Master website, grouped by area." },
};
