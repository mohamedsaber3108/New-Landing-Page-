// Text of the public pricing page when at least one product shows its prices. No number is written here:
// every price, limit and date comes from the catalogue.
import type { MatchReason } from "@/lib/pricing/match";

type PricingCopy = {
  title: string; intro: string; monthly: string; annual: string; intervalAria: string; annualNote: string; perMonth: string; perYear: string; yearSaves: string;
  country: string; showCountry: string; approx: string; charged: (usd: string) => string; perDay: (day: string) => string; separately: (sum: string) => string;
  products: string; plans: (product: string) => string; compare: string; feature: string; yes: string; no: string; comparePlans: (n: number) => string; choose: (plan: string) => string; startFree: string; request: string; opensNew: string;
  balance: string; kids: string; best: string; offerEnds: (date: string) => string; was: string;
  taxIn: string; taxInRate: (r: string) => string; taxOut: string; taxOutRate: (r: string) => string;
  courses: string; coursesNote: string; levels: Record<string, string>; topUp: (balance: string) => string;
  loading: string; failed: string;
  match: { title: string; intro: string; first: string; goals: string; goalsList: Record<"one" | "same" | "many", string>; time: string; timeList: Record<"light" | "regular", string>; show: string; result: (product: string, plan: string) => string; reasons: Record<MatchReason, string>; cheaper: (plan: string, price: string) => string; free: string };
  form: { title: (plan: string) => string; intro: string; name: string; email: string; send: string; sending: string; done: (ref: string) => string; error: string; required: string; offline: string; close: string };
  faqTitle: string;
  faq: { one: [string, string]; kids: [string, string]; currencyEg: [string, string]; currency: [string, string]; taxIn: [string, string]; taxOut: [string, string]; cancel: [string, string]; free: [string, string] };
  refunds: string;
};

export const pricingCopy: Record<"en" | "ar", PricingCopy> = {
  en: {
    title: "One goal, or all of them. Choose what fits.", intro: "Take one product, or all five together. Kids has its own plan.",
    monthly: "Monthly", annual: "Annual", intervalAria: "How you pay", annualNote: "Pay for 10 months, use 12.", perMonth: "a month", perYear: "a year", yearSaves: "Two months free compared with monthly.",
    country: "Prices for", showCountry: "Show prices", approx: "About", charged: (usd) => `You pay ${usd}.`, perDay: (d) => `About ${d} a day`, separately: (s) => `Separately: ${s}`,
    products: "Products", plans: (p) => `Plans: ${p}`, compare: "Compare every feature", feature: "Feature", yes: "Included", no: "Not included", comparePlans: (n) => `Plan ${n}`, choose: (p) => `Choose ${p}`, startFree: "Start free", request: "Request this plan", opensNew: "opens in a new tab",
    balance: "The AI balance is what the guides use when they answer you or do a task.", kids: "Kids is a separate subscription for one child.", best: "Good for most people", offerEnds: (d) => `Until ${d}`, was: "Before",
    taxIn: "Tax is included.", taxInRate: (r) => `Tax of ${r} is included.`, taxOut: "Tax may be added before you pay.", taxOutRate: (r) => `Tax of ${r} is added before you pay.`,
    courses: "One course only", coursesNote: "One payment for one course, by level. The product site shows the price of each course.", levels: { beginner: "Beginner", intermediate: "Intermediate", advanced: "Advanced" }, topUp: (b) => `Extra AI balance, ${b}`,
    loading: "Updating the prices…", failed: "The prices did not update. You still see the earlier country.",
    match: {
      title: "Which plan fits me?", intro: "Three questions. Nothing is saved.", first: "What do you want first?", goals: "How many goals at once?",
      goalsList: { one: "One goal", same: "Two goals in the same product", many: "Goals in more than one product" }, time: "How much time each week?", timeList: { light: "An hour or two", regular: "Most days" }, show: "Show my plan",
      result: (p, x) => `${p}, ${x}`,
      reasons: { free: "You use it lightly, so the free plan is enough to begin.", regular: "One product, used most weeks. You do not need the plan of all five.", bundle: "You want more than one product, and all five together cost less than the plans bought apart.", max: "You want two goals in the same product, and this plan has the higher limits.", kids: "Kids has its own plan for one child." },
      cheaper: (x, price) => `A cheaper choice: ${x}, ${price}.`, free: "free",
    },
    form: { title: (p) => `Request ${p}`, intro: "Leave your name and email. We reply with the next step. You pay nothing now.", name: "Name", email: "Email", send: "Send the request", sending: "Sending…", done: (r) => `We received your request. Your reference is ${r}.`, error: "The request was not sent", required: "Please enter your name and a valid email.", offline: "Could not reach the server. Please try again.", close: "Close" },
    faqTitle: "Questions about plans",
    faq: {
      one: ["Can I take one product?", "Yes. Each product has its own plans, and you can stay with one."],
      kids: ["Is Kids part of all five?", "No. Kids is a separate subscription for one child."],
      currencyEg: ["Which currency will I pay in?", "Egypt has its own price in Egyptian pounds."],
      currency: ["Which currency will I pay in?", "Prices are set in US dollars. An amount in your currency is a guide, and the payment page shows the exact amount before you pay."],
      taxIn: ["Is tax included?", "Yes. The price you see has tax in it."],
      taxOut: ["Is tax included?", "Tax depends on your country. The payment page shows it before you pay."],
      cancel: ["How do I cancel?", "Cancel from your account in the product where you subscribed. Refunds are explained here:"],
      free: ["Is there a free plan?", "Yes, for these products:"],
    },
    refunds: "Refunds and cancellation",
  },
  ar: {
    title: "هدف واحد أو أكثر. اختر ما يناسبك.", intro: "اشترك في منتج واحد، أو في المنتجات الخمسة معًا. وللأطفال باقة مستقلة.",
    monthly: "شهري", annual: "سنوي", intervalAria: "طريقة الدفع", annualNote: "ادفع عن 10 أشهر واستخدم 12 شهرًا.", perMonth: "شهريًا", perYear: "سنويًا", yearSaves: "شهران مجانًا مقارنةً بالدفع الشهري.",
    country: "الأسعار في", showCountry: "عرض الأسعار", approx: "حوالي", charged: (usd) => `تدفع ${usd}.`, perDay: (d) => `حوالي ${d} في اليوم`, separately: (s) => `منفصلة: ${s}`,
    products: "المنتجات", plans: (p) => `الباقات: ${p}`, compare: "قارن كل المزايا", feature: "الميزة", yes: "متاح", no: "غير متاح", comparePlans: (n) => `الباقة ${n}`, choose: (p) => `اختر ${p}`, startFree: "ابدأ مجانًا", request: "اطلب هذه الباقة", opensNew: "يفتح في تبويب جديد",
    balance: "رصيد الذكاء الاصطناعي هو ما تستخدمه الأدلة للرد عليك أو تنفيذ مهمة.", kids: "باقة الأطفال اشتراك مستقل لطفل واحد.", best: "تناسب أغلب الناس", offerEnds: (d) => `حتى ${d}`, was: "قبل العرض",
    taxIn: "السعر شامل الضريبة.", taxInRate: (r) => `السعر شامل ضريبة ${r}.`, taxOut: "قد تُضاف الضريبة قبل الدفع.", taxOutRate: (r) => `تُضاف ضريبة ${r} قبل الدفع.`,
    courses: "كورس واحد فقط", coursesNote: "دفعة واحدة لكورس واحد حسب المستوى. ويعرض موقع المنتج سعر كل كورس.", levels: { beginner: "مبتدئ", intermediate: "متوسط", advanced: "متقدم" }, topUp: (b) => `رصيد ذكاء اصطناعي إضافي، ${b}`,
    loading: "جارٍ تحديث الأسعار…", failed: "لم تتحدث الأسعار. ما زلت ترى أسعار الدولة السابقة.",
    match: {
      title: "ما الباقة المناسبة لي؟", intro: "ثلاثة أسئلة، ولا نحفظ إجاباتك.", first: "بماذا تريد أن تبدأ؟", goals: "كم هدفًا في الوقت نفسه؟",
      goalsList: { one: "هدف واحد", same: "هدفان في المنتج نفسه", many: "أهداف في أكثر من منتج" }, time: "كم من الوقت كل أسبوع؟", timeList: { light: "ساعة أو ساعتان", regular: "أغلب الأيام" }, show: "اعرض باقتي",
      result: (p, x) => `${p}، ${x}`,
      reasons: { free: "استخدامك خفيف، فالباقة المجانية تكفي للبداية.", regular: "منتج واحد تستخدمه أغلب الأسابيع، فلا تحتاج إلى باقة المنتجات الخمسة.", bundle: "تريد أكثر من منتج، والخمسة معًا أقل سعرًا من شراء كل باقة منفصلة.", max: "تريد هدفين في المنتج نفسه، وحدود هذه الباقة أعلى.", kids: "للأطفال باقة مستقلة لطفل واحد." },
      cheaper: (x, price) => `اختيار أقل سعرًا: ${x}، ${price}.`, free: "مجانًا",
    },
    form: { title: (p) => `طلب ${p}`, intro: "اترك اسمك وبريدك الإلكتروني، وسنرد عليك بالخطوة التالية. لن تدفع شيئًا الآن.", name: "الاسم", email: "البريد الإلكتروني", send: "إرسال الطلب", sending: "جارٍ الإرسال…", done: (r) => `استلمنا طلبك. رقمك المرجعي ${r}.`, error: "لم يُرسل الطلب", required: "يرجى إدخال اسمك وبريد إلكتروني صحيح.", offline: "تعذّر الاتصال. حاول مرة أخرى.", close: "إغلاق" },
    faqTitle: "أسئلة عن الباقات",
    faq: {
      one: ["هل يمكنني الاشتراك في منتج واحد؟", "نعم. لكل منتج باقاته، ويمكنك الاكتفاء بمنتج واحد."],
      kids: ["هل باقة الأطفال ضمن المنتجات الخمسة؟", "لا. باقة الأطفال اشتراك مستقل لطفل واحد."],
      currencyEg: ["بأي عملة سأدفع؟", "لمصر سعر خاص بالجنيه المصري."],
      currency: ["بأي عملة سأدفع؟", "الأسعار محددة بالدولار الأمريكي. المبلغ بعملتك تقريبي، وتعرض صفحة الدفع المبلغ الدقيق قبل أن تدفع."],
      taxIn: ["هل السعر شامل الضريبة؟", "نعم. السعر الذي تراه شامل الضريبة."],
      taxOut: ["هل السعر شامل الضريبة؟", "تختلف الضريبة حسب دولتك، وتعرضها صفحة الدفع قبل أن تدفع."],
      cancel: ["كيف ألغي الاشتراك؟", "ألغِ الاشتراك من حسابك في المنتج الذي اشتركت فيه. وتجد شرح الاسترداد هنا:"],
      free: ["هل توجد باقة مجانية؟", "نعم، في هذه المنتجات:"],
    },
    refunds: "الاسترداد والإلغاء",
  },
};
