// Home page sections changed in the shorter home (upgrade phase 3). Both
// languages have the same shape (test/home-short.test.ts). The room names are
// proper names from the Communities Docs and stay in Latin script.
import type { ProductId } from "@/data/products";

type Audience = { href: string; title: string; text: string };
type Reply = { text: string; good: boolean; why: string };
type Room = { stage: string; room: string; who: string };

export type HomeCopy = {
  audience: { eyebrow: string; title: string; items: Audience[] };
  products: { eyebrow: string; title: string; text: string; tabs: string };
  languages: { title: string; text: string; toolbar: string; badge: string; eyebrow: string; question: string; situation: string; prompt: string; replies: Reply[]; hint: string };
  communities: { title: string; text: string; toolbar: string; badge: string; eyebrow: string; question: string; prompt: string; rooms: Room[]; hint: string; result: string };
  plans: { eyebrow: string; title: string; text: string; cta: string };
  names: Record<ProductId, string>;
};

const en: HomeCopy = {
  audience: {
    eyebrow: "WHO ARE YOU?",
    title: "Start from your place.",
    items: [
      { href: "/for-individuals", title: "Individuals", text: "Skills, a job, or independent work." },
      { href: "/kids", title: "Parents", text: "Missions and projects for ages 7–15." },
      { href: "/for-enterprises", title: "Companies", text: "Train your team or find expertise." },
      { href: "/government", title: "Institutions", text: "Learning and talent partnerships." },
    ],
  },
  products: {
    eyebrow: "SIX PRODUCTS. EACH WITH A PURPOSE.",
    title: "See what you can do.",
    text: "One small example from each product, before you open it.",
    tabs: "Choose a product",
  },
  languages: {
    title: "Speak in the situation, not in the exercise.",
    text: "Train the work situations you meet: a meeting, a delay, a client call. You speak from the first week.",
    toolbar: "ONE WORK SITUATION",
    badge: "Interactive example",
    eyebrow: "ENGLISH AT WORK",
    question: "What would you say?",
    situation: "Your manager wants the report tomorrow. You need until Thursday.",
    prompt: "Pick the best reply:",
    replies: [
      { text: "No, I can’t.", good: false, why: "It is clear, but it closes the talk. Your manager does not know when the report will come." },
      { text: "I can send it on Thursday. Would a short summary tomorrow help?", good: true, why: "Good choice. You give a real date and offer something useful for tomorrow." },
      { text: "Yes, no problem.", good: false, why: "It sounds polite, but it is a promise you cannot keep. Say the real date now." },
    ],
    hint: "Choose a reply to see how it sounds at work.",
  },
  communities: {
    title: "Meet the people at your stage.",
    text: "Four rooms follow your path from student to professional. When your stage changes, your room changes, and your record moves with you.",
    toolbar: "FIND YOUR ROOM",
    badge: "Interactive example",
    eyebrow: "FOUR ROOMS",
    question: "Which room fits me now?",
    prompt: "Pick your stage:",
    rooms: [
      { stage: "I am a student", room: "StudentZone", who: "Students building their first skills." },
      { stage: "I want my first job", room: "LaunchPad", who: "People taking their first step into work." },
      { stage: "I freelance, or I hire freelancers", room: "FreelanceSpace", who: "Freelancers and the clients who hire them." },
      { stage: "I hire for a company", room: "HR Connect", who: "Employers and hiring teams meeting candidates." },
    ],
    hint: "Pick a stage to see its room.",
    result: "Your room:",
  },
  plans: {
    eyebrow: "PLANS",
    title: "Each product has its own plans.",
    text: "Compare them in one place, then choose the one that fits your goal.",
    cta: "See the plans",
  },
  names: { education: "Education", career: "Career", freelancing: "Freelancing", kids: "Kids", languages: "Languages", communities: "Communities" },
};

const ar: HomeCopy = {
  audience: {
    eyebrow: "من أنت؟",
    title: "ابدأ من مكانك.",
    items: [
      { href: "/for-individuals", title: "الأفراد", text: "مهارات، أو وظيفة، أو عمل مستقل." },
      { href: "/kids", title: "أولياء الأمور", text: "مهام ومشروعات للأعمار من 7 إلى 15 سنة." },
      { href: "/for-enterprises", title: "الشركات", text: "درّب فريقك أو اعثر على خبرة." },
      { href: "/government", title: "المؤسسات والجهات", text: "شراكات للتعلّم والمواهب." },
    ],
  },
  products: {
    eyebrow: "ستة منتجات، لكل منها دور",
    title: "شاهد ما يمكنك فعله.",
    text: "مثال صغير من كل منتج قبل أن تفتحه.",
    tabs: "اختر منتجًا",
  },
  languages: {
    title: "تحدّث في الموقف، لا في التمرين.",
    text: "تدرّب على مواقف العمل التي تقابلها: اجتماع، أو تأخير، أو مكالمة مع عميل. وتتحدث من الأسبوع الأول.",
    toolbar: "موقف عمل واحد",
    badge: "مثال تفاعلي",
    eyebrow: "الإنجليزية في العمل",
    question: "ماذا ستقول؟",
    situation: "مديرك يريد التقرير غدًا، وأنت تحتاج إلى وقت حتى الخميس.",
    prompt: "اختر أفضل رد:",
    replies: [
      { text: "No, I can’t.", good: false, why: "الرد واضح لكنه يغلق الكلام. مديرك لا يعرف متى سيصل التقرير." },
      { text: "I can send it on Thursday. Would a short summary tomorrow help?", good: true, why: "اختيار جيد. ذكرت موعدًا حقيقيًا وعرضت شيئًا مفيدًا للغد." },
      { text: "Yes, no problem.", good: false, why: "الرد مهذب لكنه وعد لا تستطيع الوفاء به. اذكر الموعد الحقيقي الآن." },
    ],
    hint: "اختر ردًا لترى كيف يبدو في العمل.",
  },
  communities: {
    title: "تعرّف على من هم في مرحلتك.",
    text: "أربع غرف ترافق طريقك من طالب إلى محترف. عندما تتغير مرحلتك تتغير غرفتك، وينتقل سجلك معك.",
    toolbar: "اعثر على غرفتك",
    badge: "مثال تفاعلي",
    eyebrow: "أربع غرف",
    question: "أي غرفة تناسبني الآن؟",
    prompt: "اختر مرحلتك:",
    rooms: [
      { stage: "أنا طالب", room: "StudentZone", who: "الطلاب الذين يبنون مهاراتهم الأولى." },
      { stage: "أريد أول وظيفة", room: "LaunchPad", who: "من يخطون خطوتهم الأولى في العمل." },
      { stage: "أعمل مستقلًا أو أوظف مستقلين", room: "FreelanceSpace", who: "المستقلون والعملاء الذين يوظفونهم." },
      { stage: "أوظف لشركة", room: "HR Connect", who: "أصحاب العمل وفرق التوظيف عند لقاء المرشحين." },
    ],
    hint: "اختر مرحلة لترى غرفتها.",
    result: "غرفتك:",
  },
  plans: {
    eyebrow: "الباقات",
    title: "لكل منتج باقاته.",
    text: "قارن بينها في مكان واحد، ثم اختر ما يناسب هدفك.",
    cta: "شاهد الباقات",
  },
  names: { education: "التعليم", career: "المسار المهني", freelancing: "العمل الحر", kids: "الأطفال", languages: "اللغات", communities: "المجتمعات" },
};

export const homeCopy: Record<"en" | "ar", HomeCopy> = { en, ar };
