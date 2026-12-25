// The longer text of the inner pages (landing upgrade, phase 2). Both languages sit side by side, so
// one can't be added without the other. Facts come from content/docs. Each item can be edited in
// admin (lib/content/registry.ts, "page_<slug>"); order, layout and links stay here.
// A body may have several lines: the first is the paragraph, the rest become a list.
import type { ProductId } from "@/data/products";

type Lang = "en" | "ar";
type Two = [en: string, ar: string];
export type RichItem = { id: string; title: Two; body: Two; link?: { href: string; label: Two }; products?: ProductId[] };
/** cards: a grid. steps: a numbered list. paths and questions: open and close, no script. example: a marked box. */
export type RichBlock = { kind: "cards" | "steps" | "paths" | "questions" | "example"; heading?: Two; note?: Two; items: RichItem[] };

const it = (id: string, en: string, ar: string, enBody: string, arBody: string, extra: Partial<RichItem> = {}): RichItem => ({ id, title: [en, ar], body: [enBody, arBody], ...extra });
const read = (href: string, en = "Read more", ar = "اقرأ المزيد") => ({ link: { href, label: [en, ar] as Two } });

export const RICH_SLUGS = ["about", "for-individuals", "for-talent", "kids", "how-it-works", "trust", "guide"] as const;
export type RichSlug = (typeof RICH_SLUGS)[number];
export const isRich = (slug: string): slug is RichSlug => (RICH_SLUGS as readonly string[]).includes(slug);

export const richPages: Record<RichSlug, RichBlock[]> = {
  about: [
    { kind: "cards", items: [
      it("what", "What is USAM?", "ما هي يوزام؟", "USAM is an ecosystem of six products that turns learning into skills, jobs and income. It stays with you from the first real skill to paid work.", "يوزام منظومة من ستة منتجات تحوّل التعلّم إلى مهارات ووظائف ودخل. ترافقك من أول مهارة حقيقية إلى عمل مدفوع."),
      it("mission", "Our mission", "رسالتنا", "To make the path from learning to work clear and practical for every person in our region, in their own language.", "أن يصبح الطريق من التعلّم إلى العمل واضحًا وعمليًا لكل شخص في منطقتنا، وبلغته."),
    ] },
    { kind: "steps", heading: ["Learn. Grow. Earn.", "تعلّم. تطوّر. اكسب."], items: [
      it("learn", "Learn", "تعلّم", "Practical skills through short cards, simulations and projects. Not recorded lectures.", "مهارات عملية ببطاقات قصيرة ومحاكاة ومشروعات، وليست محاضرات مسجّلة."),
      it("grow", "Grow", "تطوّر", "A CV, interview practice and career direction, based on what you can do.", "سيرة ذاتية وتدريب على المقابلات وتوجيه مهني، بناءً على ما تستطيع فعله."),
      it("earn", "Earn", "اكسب", "A job, or independent work with payment by milestones.", "وظيفة، أو عمل مستقل بدفعات مرحلية."),
    ] },
    { kind: "cards", heading: ["How we work", "كيف نعمل"], items: [
      it("doing", "By doing", "بالممارسة", "Each step asks you to do something, not only to watch.", "كل خطوة تطلب منك أن تفعل شيئًا، لا أن تشاهد فقط."),
      it("evidence", "With evidence", "بالدليل", "We show work, not claims.", "نعرض العمل، لا الادعاءات."),
      it("ai", "AI with one clear job", "ذكاء اصطناعي بمهمة واضحة", "Each AI guide has one clear job. You make the decision.", "لكل دليل ذكاء اصطناعي مهمة واحدة واضحة، والقرار لك."),
    ] },
  ],
  "for-individuals": [
    { kind: "paths", heading: ["Which one is closest to you?", "أي حالة أقرب إليك؟"], items: [
      it("student", "I am a student", "أنا طالب", "You want a first real skill before you graduate.\nFinish one step in Education.\nTry a simulation of the job.\nMeet other students in StudentZone.\nToday: finish one short step. It can take 15 minutes.", "تريد أول مهارة حقيقية قبل التخرج.\nأنهِ خطوة واحدة في التعليم.\nجرّب محاكاة للوظيفة.\nتعرّف على طلاب مثلك في غرفة الطلاب بالمجتمعات.\nاليوم: أنهِ خطوة قصيرة واحدة، وقد تأخذ 15 دقيقة.", { products: ["education", "communities"] }),
      it("work", "I am looking for work", "أبحث عن عمل", "You apply and hear nothing back.\nFix your CV for one role.\nPractise the interview with Rasheed.\nSave a search and get alerts.\nToday: choose one role, and read your CV as if you were hiring.", "تقدّم ولا يصلك رد.\nجهّز سيرتك الذاتية لوظيفة واحدة.\nتدرّب على المقابلة مع رشيد.\nاحفظ بحثًا وتابع التنبيهات.\nاليوم: اختر وظيفة واحدة، واقرأ سيرتك كأنك أنت من يوظّف.", { products: ["career", "education"] }),
      it("income", "I want independent income", "أريد دخلًا مستقلًا", "You have a skill and no clients.\nDescribe one service with a clear result.\nPrepare one work sample.\nLet Daleel point you to projects that match.\nToday: write the result that your client receives, in one sentence.", "لديك مهارة وليس لديك عملاء.\nصف خدمة واحدة بنتيجة واضحة.\nجهّز نموذج عمل واحدًا.\nدع «دليل» يرشدك إلى مشروعات تناسبك.\nاليوم: اكتب في جملة واحدة النتيجة التي يستلمها عميلك.", { products: ["freelancing", "communities"] }),
      it("language", "I need a language for work", "أحتاج لغة للعمل", "You understand, and stop when it is time to speak.\nChoose a situation from your work.\nSpeak from the first week.\nUse it in an interview or a call.\nToday: say out loud how you would open a client call.", "تفهم، وتتوقف عندما يحين وقت الكلام.\nاختر موقفًا من عملك.\nتحدّث من الأسبوع الأول.\nاستخدمه في مقابلة أو مكالمة.\nاليوم: قل بصوت مسموع كيف تبدأ مكالمة مع عميل.", { products: ["languages", "career"] }),
    ] },
  ],
  "for-talent": [
    { kind: "steps", heading: ["How a project runs", "كيف يسير المشروع"], items: [
      it("understand", "Understand", "الفهم", "The brief is read for the result the client really needs.", "يُقرأ وصف العميل لمعرفة النتيجة التي يحتاجها فعلًا."),
      it("scope", "Scope", "النطاق", "The work is divided into clear deliverables and milestones.", "يُقسَّم العمل إلى مخرجات ومراحل واضحة."),
      it("price", "Price", "السعر", "The price comes from the scope, not from a bidding war.", "يأتي السعر من النطاق، لا من التخمين أو المزايدة."),
      it("route", "Route", "التوجيه", "The project goes to the freelancer or team whose skills fit.", "يذهب المشروع إلى المستقل أو الفريق الذي تناسبه مهاراته."),
      it("verify", "Verify", "التحقق", "Each delivery is checked before its payment is released.", "يُراجع كل تسليم قبل صرف دفعته."),
    ] },
    { kind: "cards", items: [
      it("milestones", "Payment by milestones", "الدفع بالمراحل", "The payment is held for each milestone and released after the delivery is checked. The deliverable and the amount are agreed before work starts.", "تُحجز الدفعة لكل مرحلة وتُصرف بعد مراجعة التسليم. ويُتفق على المخرج والمبلغ قبل بدء العمل.", read("/docs/freelancing/payments-and-milestones", "How milestones work", "كيف تعمل المراحل")),
      it("sample", "What a good work sample shows", "ماذا يُظهر نموذج العمل الجيد", "Answer these four questions. Leave out anything you cannot support.\nWhat was the problem?\nWhat did you do?\nWhat changed?\nWhat proof can you show?", "أجب عن هذه الأسئلة الأربعة، واترك أي شيء لا تستطيع إثباته.\nما المشكلة؟\nماذا فعلت؟\nماذا تغيّر؟\nما الدليل الذي تعرضه؟"),
      it("choice", "A job or independent work?", "وظيفة أم عمل مستقل؟", "Choose a job for a fixed salary, a team and one employer. Choose independent work to pick your projects and set your scope. You can start with one and try the other later.", "اختر الوظيفة إذا أردت راتبًا ثابتًا وفريقًا وصاحب عمل واحدًا. واختر العمل المستقل إذا أردت أن تنتقي مشروعاتك وتحدد نطاقها. تستطيع أن تبدأ بأحدهما وتجرّب الآخر لاحقًا."),
    ] },
  ],
  kids: [
    { kind: "steps", heading: ["What your child makes", "ماذا يصنع طفلك"], items: [
      it("ask", "Ask a question", "يسأل سؤالًا", "Every mission starts with something worth knowing.", "تبدأ كل مهمة بشيء يستحق أن يعرفه."),
      it("discover", "Discover the answer", "يكتشف الإجابة", "Step by step, with a companion for that world.", "خطوة بخطوة، مع رفيق متخصص في هذا العالم."),
      it("make", "Make something with it", "يصنع بها شيئًا", "A small game, a story, a design or a solved puzzle.", "لعبة صغيرة، أو قصة، أو تصميم، أو لغز محلول."),
      it("share", "Share it safely", "يشاركه بأمان", "Inside the safe space. There is no open public sharing.", "داخل المساحة الآمنة. لا توجد مشاركة عامة مفتوحة."),
    ] },
    { kind: "cards", heading: ["How safety works", "كيف نحافظ على الأمان"], items: [
      it("account", "You come first", "أنت أولًا", "A verified parent account comes first. Then you create your child's profile.", "يبدأ الأمر بحساب موثّق لولي الأمر، ثم تنشئ أنت ملف طفلك.", read("/docs/kids-and-families/parent-controls", "Parent account", "حساب ولي الأمر")),
      it("report", "You see progress each month", "ترى التقدّم كل شهر", "You receive a report: worlds visited, missions completed and skills built.", "يصلك تقرير: العوالم التي زارها، والمهمات التي أكملها، والمهارات التي بناها.", read("/docs/kids-and-families/progress-reports", "Progress reports", "تقارير التقدّم")),
    ] },
    { kind: "example", note: ["Example", "مثال"], items: [
      it("sample", "A monthly report could look like this", "قد يبدو التقرير الشهري هكذا", "This month: 3 missions in Coding and 1 in Creativity.\nMade: a small maze game.\nTalk about: how did you choose the path?", "هذا الشهر: 3 مهمات في البرمجة ومهمة واحدة في الإبداع.\nصنع: لعبة متاهة صغيرة.\nتحدّثوا عن: كيف اخترت الطريق؟"),
    ] },
    { kind: "cards", heading: ["Five worlds, ages 7 to 15", "خمسة عوالم، من 7 إلى 15 سنة"], items: [
      it("english", "English", "الإنجليزية", "Use English to do things inside the story.", "يستخدم الإنجليزية لإنجاز أشياء داخل القصة."),
      it("coding", "Coding", "البرمجة", "Make games and small programs.", "يصنع ألعابًا وبرامج صغيرة."),
      it("ai", "AI", "الذكاء الاصطناعي", "Understand and use AI in an age-appropriate way.", "يفهم الذكاء الاصطناعي ويستخدمه بطريقة تناسب عمره."),
      it("creativity", "Creativity", "الإبداع", "Design and make their own projects.", "يصمم ويصنع مشروعاته الخاصة."),
      it("thinking", "Thinking", "التفكير", "Solve problems and reason step by step.", "يحل المشكلات ويفكر خطوة بخطوة."),
    ] },
    { kind: "example", note: ["10 minutes, no screen", "10 دقائق من غير شاشة"], items: [
      it("activity", "Try this together today", "جرّبوا هذا معًا اليوم", "Explain a machine to someone who has never seen it.\nChoose a machine at home.\nYour child explains how it works.\nAsk one question: \"What happens if we remove this part?\"", "اشرحوا جهازًا لشخص لم يره من قبل.\nاختاروا جهازًا في البيت.\nيشرح طفلك كيف يعمل.\nاسأل سؤالًا واحدًا: «ماذا يحدث لو أزلنا هذا الجزء؟»"),
    ] },
    { kind: "questions", heading: ["Questions parents ask", "أسئلة أولياء الأمور"], items: [
      it("q-age", "What age is it for?", "لأي عمر؟", "7 to 15 years.", "من 7 إلى 15 سنة."),
      it("q-alone", "Can my child sign up alone?", "هل يسجّل طفلي وحده؟", "No. A verified parent account comes first.", "لا. يبدأ الأمر بحساب موثّق لولي الأمر."),
      it("q-guide", "Who helps my child inside?", "من يساعد طفلي في الداخل؟", "Azouz, the guide of USAM Kids. It explains ideas in a way that suits the child's age.", "عزوز، دليل يوزام للأطفال. يبسّط الأفكار بطريقة تناسب عمر الطفل."),
    ] },
  ],
  "how-it-works": [
    { kind: "steps", heading: ["From a goal to real work", "من هدف إلى عمل حقيقي"], items: [
      it("goal", "Goal", "الهدف", "Choose what you want to reach. The guide suggests where to start.", "اختر ما تريد الوصول إليه، ويقترح الدليل من أين تبدأ."),
      it("cards", "Cards", "البطاقات", "Learn one idea, then use it. There are five types.", "تعلّم فكرة واحدة ثم استخدمها. وهناك خمسة أنواع."),
      it("simulation", "Simulation", "المحاكاة", "Work through a real situation without real risk.", "تعامل مع موقف واقعي من غير خطر حقيقي."),
      it("project", "Project", "المشروع", "Make something that you can show and explain.", "اصنع شيئًا تستطيع أن تعرضه وتشرحه."),
      it("work", "Work", "العمل", "Take it to a job in Career, or to a client in Freelancing.", "خذه إلى وظيفة في المسار المهني، أو إلى عميل في العمل الحر."),
    ] },
    { kind: "cards", heading: ["The five cards, with one idea", "البطاقات الخمس بفكرة واحدة"], note: ["The idea here: a clear email subject.", "الفكرة هنا: عنوان واضح لرسالة بريد."], items: [
      it("knowledge", "Knowledge", "المعرفة", "\"A good subject says what you need and by when.\"", "«العنوان الجيد يقول ماذا تحتاج ومتى.»"),
      it("quiz", "Quiz", "الاختبار", "\"Which is clearer: 'Question' or 'Approve the budget by Thursday'?\"", "«أيهما أوضح: عنوان سؤال، أم عنوان اعتماد الميزانية قبل الخميس؟»"),
      it("action", "Action", "التطبيق", "\"Rewrite the subject of the last email you sent.\"", "«أعد كتابة عنوان آخر رسالة أرسلتها.»"),
      it("discussion", "Discussion", "النقاش", "\"Compare your subject with two others. Which one would you open first?\"", "«قارن عنوانك بعنوانين آخرين. أيها ستفتح أولًا؟»"),
      it("power", "Power", "القوة", "\"Write three subjects for three different readers.\"", "«اكتب ثلاثة عناوين لثلاثة قرّاء مختلفين.»"),
    ] },
  ],
  trust: [
    { kind: "cards", heading: ["What each product does", "ما يفعله كل منتج"], items: [
      it("jobs", "Checked jobs", "وظائف تمت مراجعتها", "Every listing on USAM Career is checked against its source before it appears.", "كل وظيفة على يوزام للمسار المهني تُراجع مقابل مصدرها قبل أن تظهر."),
      it("payments", "Protected payments", "دفعات محمية", "In Freelancing, payment is held for each milestone and released after the delivery is checked.", "في العمل الحر، تُحجز الدفعة لكل مرحلة وتُصرف بعد مراجعة التسليم.", read("/docs/freelancing/payments-and-milestones")),
      it("children", "Children first", "الأطفال أولًا", "A verified parent account comes before any child profile. There is no open public sharing.", "حساب ولي الأمر الموثّق يأتي قبل أي ملف للطفل. ولا توجد مشاركة عامة مفتوحة.", read("/docs/kids-and-families/parent-controls")),
      it("ai", "AI with limits", "ذكاء اصطناعي بحدود", "Each AI guide has one clear job. Check its advice before an important decision.", "لكل دليل ذكاء اصطناعي مهمة واضحة واحدة. راجع نصيحته قبل أي قرار مهم.", { link: { href: "/ai-use", label: ["AI and your data", "الذكاء الاصطناعي وبياناتك"] } }),
    ] },
    { kind: "cards", heading: ["How to stay safe", "كيف تبقى آمنًا"], items: [
      it("address", "Check the address", "تأكد من العنوان", "Our addresses end in usamif.com. Look before you sign in or pay.", "عناويننا تنتهي بـ usamif.com. انظر إليها قبل تسجيل الدخول أو الدفع."),
      it("password", "Keep your password", "احتفظ بكلمة المرور", "We never ask for your password by email or chat.", "لا نطلب كلمة المرور أبدًا عبر البريد أو المحادثة."),
      it("rights", "Use your data rights", "استخدم حقوقك في بياناتك", "Ask for a copy, a correction or a deletion of what this website holds about you.", "اطلب نسخة مما يحتفظ به هذا الموقع عنك، أو تصحيحه، أو حذفه.", { link: { href: "/privacy-requests", label: ["Make a request", "قدّم طلبًا"] } }),
      it("problem", "Tell us", "أخبرنا", "Something looks wrong? Write to support@usamif.com.", "لاحظت شيئًا مريبًا؟ راسلنا على support@usamif.com."),
    ] },
  ],
  guide: [
    { kind: "cards", heading: ["Four AI guides inside the products", "أربعة أدلة ذكاء اصطناعي داخل المنتجات"], items: [
      it("masar", "Masar, in Education", "مسار، في التعليم", "Tracks your progress and answers at the card where you stopped. Ask Masar to:\nExplain the card you are on in a different way.\nTell you what to review before a quiz or a simulation.\nSuggest the next course or bundle.", "يتابع تقدّمك ويجيبك من البطاقة التي توقفت عندها. اطلب من مسار أن:\nيشرح البطاقة التي أنت عليها بطريقة مختلفة.\nيخبرك ماذا تراجع قبل اختبار أو محاكاة.\nيقترح الدورة أو الحزمة التالية.", read("/docs/ai-guides/masar", "About Masar", "عن مسار")),
      it("rasheed", "Rasheed, in Career", "رشيد، في المسار المهني", "Coaches your CV, your interviews and your next role. Ask Rasheed to:\nReview your CV for a specific role.\nRun a mock interview and give feedback.\nPoint you to roles that fit your skills.", "يرافقك في السيرة الذاتية والمقابلات والوظيفة التالية. اطلب من رشيد أن:\nيراجع سيرتك الذاتية لوظيفة محددة.\nيجري معك مقابلة تجريبية ويعطيك ملاحظات.\nيدلّك على الوظائف التي تناسب مهاراتك.", read("/docs/ai-guides/rasheed", "About Rasheed", "عن رشيد")),
      it("daleel", "Daleel, in Freelancing", "دليل، في العمل الحر", "Matches skills to real demand. Ask Daleel to:\nFind projects that match your skills.\nTell you which skills are in demand now.\nHelp you understand a brief before you take it on.", "يطابق المهارات مع الطلب الحقيقي. اطلب من دليل أن:\nيجد مشروعات تناسب مهاراتك.\nيخبرك بالمهارات المطلوبة الآن.\nيساعدك على فهم وصف مشروع قبل أن تقبله.", read("/docs/ai-guides/daleel", "About Daleel", "عن دليل")),
      it("azouz", "Azouz, in Kids", "عزوز، في الأطفال", "Explains big ideas, such as coding, in a way that suits the child's age. It works inside a profile that a parent created.", "يبسّط الأفكار الكبيرة، مثل البرمجة، بطريقة تناسب عمر الطفل. ويعمل داخل ملف أنشأه ولي الأمر.", read("/docs/ai-guides/azouz", "About Azouz", "عن عزوز")),
    ] },
  ],
};

export type RichValues = Record<string, string>;
export type RichView = { kind: RichBlock["kind"]; heading?: string; note?: string; items: { id: string; title: string; body: string; link?: { href: string; label: string }; products?: ProductId[] }[] };

/** The blocks of a page in one language, with published admin text over the built-in text. */
export function richView(slug: RichSlug, locale: Lang, published?: RichValues): RichView[] {
  const i = locale === "ar" ? 1 : 0;
  const text = (name: string, fallback: string) => published?.[name]?.trim() || fallback;
  return richPages[slug].map((b) => ({
    kind: b.kind, heading: b.heading?.[i], note: b.note?.[i],
    items: b.items.map((x) => ({ id: x.id, title: text(`${x.id}_title`, x.title[i]), body: text(`${x.id}_body`, x.body[i]), link: x.link && { href: x.link.href, label: x.link.label[i] }, products: x.products })),
  }));
}

/** Ecosystem table (step 2.6). The names and links come from the product registry. */
export const ecosystemTable: Record<ProductId, { when: Two; leave: Two; guide?: Two; with: ProductId[] }> = {
  education: { when: ["You need a skill", "تحتاج مهارة"], leave: ["A finished path and a certificate", "مسار مكتمل وشهادة"], guide: ["Masar", "مسار"], with: ["career", "languages"] },
  career: { when: ["You want a job", "تريد وظيفة"], leave: ["A CV, interview practice and applications", "سيرة ذاتية وتدريب على المقابلات وتقديمات"], guide: ["Rasheed", "رشيد"], with: ["education", "communities"] },
  freelancing: { when: ["You sell or need a service", "تقدّم خدمة أو تحتاجها"], leave: ["A delivered project and a record of it", "مشروع مُسلّم وسجل له"], guide: ["Daleel", "دليل"], with: ["education", "communities"] },
  kids: { when: ["Your child is 7 to 15", "عمر طفلك من 7 إلى 15"], leave: ["Something your child made", "شيء صنعه طفلك"], guide: ["Azouz", "عزوز"], with: [] },
  languages: { when: ["You must speak at work", "تحتاج أن تتحدث في العمل"], leave: ["Situations that you can handle", "مواقف تستطيع التعامل معها"], with: ["career", "freelancing"] },
  communities: { when: ["You need people around your stage", "تحتاج أشخاصًا في مرحلتك"], leave: ["A professional identity and contacts", "هوية مهنية ومعارف"], with: ["career", "freelancing"] },
};
export const ecosystemHead = { title: ["Six products, side by side", "المنتجات الستة جنبًا إلى جنب"], product: ["Product", "المنتج"], when: ["Use it when", "استخدمه عندما"], leave: ["You leave with", "تخرج بـ"], guide: ["Guide", "الدليل"], with: ["Works well with", "يناسبه"], none: ["None", "لا يوجد"] } satisfies Record<string, Two>;

/** One main action and up to three links at the end of each page (step 2.1). At least one is a Docs article. */
export type NextStep = { action: { guide: true } | { product: ProductId } | { href: string; label: Two }; links: { href: string; label: Two; note: Two }[] };
const L = (href: string, en: string, ar: string, enNote: string, arNote: string) => ({ href, label: [en, ar] as Two, note: [enNote, arNote] as Two });
const D = {
  what: L("/docs/getting-started/what-is-usam", "What is USAM", "ما هي يوزام", "The full picture in one page.", "الصورة الكاملة في صفحة واحدة."),
  choose: L("/docs/getting-started/choose-your-platform", "Choose your platform", "اختر منصتك", "Compare the products by need.", "قارن المنتجات حسب احتياجك."),
  how: L("/how-it-works", "How USAM works", "كيف تعمل يوزام", "From a goal to real work, in five steps.", "من هدف إلى عمل حقيقي في خمس خطوات."),
  eco: L("/ecosystem", "The six products", "المنتجات الستة", "What each one is for.", "دور كل منتج."),
  people: L("/for-individuals", "For individuals", "للأفراد", "Four situations, four paths.", "أربع حالات وأربعة مسارات."),
  cards: L("/docs/education/courses", "Courses and cards", "الدورات والبطاقات", "How a course is built.", "كيف تُبنى الدورة."),
  sims: L("/docs/education/simulations-and-practice", "Simulations and practice", "المحاكاة والتطبيق", "Practise before the real thing.", "تدرّب قبل الموقف الحقيقي."),
  safety: L("/docs/account-and-privacy/trust-and-safety", "Trust and safety", "الثقة والأمان", "What is built into each product.", "ما هو مدمج في كل منتج."),
  faq: L("/faq", "Questions", "الأسئلة الشائعة", "Short answers before you start.", "إجابات قصيرة قبل أن تبدأ."),
};
export const nextSteps: Record<string, NextStep> = {
  about: { action: { guide: true }, links: [D.what, D.eco, L("/contact", "Contact us", "تواصل معنا", "Questions and partnerships.", "الأسئلة والشراكات.")] },
  ecosystem: { action: { guide: true }, links: [D.choose, D.how, D.people] },
  explore: { action: { guide: true }, links: [D.choose, D.people, D.faq] },
  "how-it-works": { action: { guide: true }, links: [D.cards, D.sims, D.eco] },
  "for-individuals": { action: { guide: true }, links: [D.choose, L("/docs/career/profile-and-applications", "CV and applications", "السيرة الذاتية والتقديم", "Prepare once, apply many times.", "جهّز مرة وتقدّم مرات."), L("/for-talent", "Independent work", "العمل المستقل", "How a project runs.", "كيف يسير المشروع.")] },
  "for-enterprises": { action: { href: "#enquiry-form", label: ["Send your brief", "أرسل احتياجك"] }, links: [L("/docs/enterprises-and-government/for-enterprises", "Guide for enterprises", "دليل المؤسسات", "Hiring, training and projects.", "التوظيف والتدريب والمشروعات."), L("/docs/career/for-employers", "For employers", "لأصحاب العمل", "Find candidates in Career.", "اعثر على المرشحين في المسار المهني."), L("/docs/languages/for-teams-and-institutions", "Languages for teams", "اللغات للفرق", "Team programmes and cohorts.", "برامج الفرق والمجموعات.")] },
  government: { action: { href: "#enquiry-form", label: ["Send your proposal", "أرسل مقترحك"] }, links: [L("/docs/enterprises-and-government/for-government", "Guide for government", "دليل الجهات الحكومية", "Pathways and partnership scope.", "المسارات ونطاق الشراكة."), D.safety, D.eco] },
  "for-talent": { action: { product: "freelancing" }, links: [L("/docs/freelancing/how-a-project-runs", "How a project runs", "كيف يسير المشروع", "The five stages in detail.", "المراحل الخمس بالتفصيل."), L("/docs/freelancing/posting-and-finding-work", "Find work", "اعثر على عمل", "From a profile to a first project.", "من الملف إلى أول مشروع."), L("/docs/career/interview-practice", "Interview practice", "التدرّب على المقابلات", "When you choose a job.", "عندما تختار الوظيفة.")] },
  kids: { action: { product: "kids" }, links: [L("/docs/kids-and-families/parent-controls", "Parent account and controls", "حساب ولي الأمر والتحكم", "What you manage.", "ما الذي تديره."), L("/docs/kids-and-families/five-worlds", "The five worlds", "العوالم الخمسة", "What happens in each one.", "ماذا يحدث في كل عالم."), D.safety] },
  pricing: { action: { guide: true }, links: [L("/docs/payments-and-billing/plans", "Plans", "الخطط", "How plans work.", "كيف تعمل الخطط."), L("/payments", "Payment security", "أمان الدفع", "How and where you pay.", "كيف وأين تدفع."), L("/refunds", "Refunds", "الاسترداد", "Cancel or ask for a refund.", "الإلغاء أو طلب الاسترداد.")] },
  contact: { action: { guide: true }, links: [L("/docs/help/contact-support", "Get help", "احصل على مساعدة", "Which channel to use.", "أي قناة تستخدم."), D.faq, L("/status", "Product status", "حالة المنتجات", "Check before you write.", "راجعها قبل أن تكتب.")] },
  trust: { action: { href: "/legal", label: ["Read our policies", "اقرأ سياساتنا"] }, links: [D.safety, L("/docs/account-and-privacy/ai-and-data-use", "AI and data use", "الذكاء الاصطناعي واستخدام البيانات", "What happens to your data.", "ماذا يحدث لبياناتك."), L("/status", "Product status", "حالة المنتجات", "Is a product working now?", "هل يعمل المنتج الآن؟")] },
  faq: { action: { guide: true }, links: [L("/docs/help/faq", "More answers", "إجابات أكثر", "The Docs question page.", "صفحة الأسئلة في الوثائق."), D.how, L("/contact", "Contact us", "تواصل معنا", "If the answer is not here.", "إذا لم تجد الإجابة هنا.")] },
  guide: { action: { href: "/explore", label: ["Search instead", "ابحث بدلًا من ذلك"] }, links: [L("/docs/ai-guides/ai-guides-overview", "The AI guides", "أدلة الذكاء الاصطناعي", "What each one can do.", "ماذا يستطيع كل دليل."), D.eco, D.faq] },
};
export const nextTitle: Two = ["Your next step", "خطوتك التالية"];
