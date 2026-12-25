"use client";

import Link from "./nav-link";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { BookOpen, BriefcaseBusiness, Blocks, Baby, Check, CheckCircle2, GraduationCap, UserRound, Building2, Landmark, Code2, FileText, MessageSquare, Compass, Layers, ShieldCheck, X, Plus, Bot, RotateCcw, Languages, Users } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { products, type ProductId } from "@/data/products";
import { resolveGuideIntent, type GuideIntent } from "@/lib/guide-intent";
import { handoffUrl } from "@/lib/handoff";
import { homeCopy } from "@/lib/copy/home";
import { CommunitiesDemo, LanguagesDemo, ProductChapters } from "./home-demos";

type Locale = "en" | "ar";
const icons = { education: GraduationCap, career: BriefcaseBusiness, freelancing: Blocks, kids: Baby, languages: Languages, communities: Users };
const names = { en: homeCopy.en.names, ar: homeCopy.ar.names };
const audienceIcons = [UserRound, Baby, Building2, Landmark];
const getProduct = (id: ProductId) => products.find(p => p.id === id)!;

// LM-NF-01: the link carries from=usam, the page language and, from the
// guide and the journey, a fixed goal code (lib/handoff.ts). No typed text.
function Destination({ id, locale, children, goal = false }: { id: ProductId; locale: Locale; children?: ReactNode; goal?: boolean }) {
  return <a className="primary-button" href={handoffUrl(id, { lang: locale, goal })} target="_blank" rel="noreferrer">{children || (locale === "ar" ? `استكشف ${names.ar[id]}` : `Explore ${names.en[id]}`)}<span className="sr-only">{locale === "ar" ? "، يفتح في تبويب جديد" : ", opens in a new tab"}</span></a>;
}

const journey = {
  en: {
    grow: { name: "Build my future", goal: "I want to move into data analysis.", steps: [
      { id: "education", verb: "Learn", title: "Give your ambition a skill.", text: "Explore a learning path, practise the essentials, and turn a concept into something you can explain.", output: "A practical project", detail: "A small analysis. A clear finding. Evidence of what you learned.", tags: ["Learning paths", "Practice", "Feedback"] },
      { id: "career", verb: "Grow", title: "Make your progress visible.", text: "Prepare how you present your skills. Explore your career direction, work on your CV, and practise for interviews.", output: "A stronger career story", detail: "Connect what you can do with the opportunities you want to explore.", tags: ["CV", "Interview practice", "Career direction"] },
      { id: "freelancing", verb: "Earn", title: "Choose how you want to work.", text: "Explore independent work through Freelancing, or continue discovering job opportunities in Career. You choose your next step.", output: "Your next opportunity", detail: "Employment or independent work: two different ways to put your skills to use.", tags: ["Independent work", "Expertise", "Opportunities"] }
    ] },
    project: { name: "Get a project done", goal: "I need the right expertise for my project.", steps: [
      { id: "freelancing", verb: "Define", title: "Start with the result you need.", text: "Describe the outcome, the skills involved, and what a successful delivery would look like.", output: "A clearer project brief", detail: "A defined outcome makes it easier to find relevant expertise.", tags: ["Services", "Solutions", "Project needs"] },
      { id: "freelancing", verb: "Connect", title: "Find the right expertise.", text: "Explore specialists, services, or teams based on the work you need to accomplish.", output: "A relevant specialist", detail: "Choose the kind of support that fits your project.", tags: ["Talent", "Experts", "Teams"] },
      { id: "education", verb: "Develop", title: "Build capability for what comes next.", text: "If your team needs to develop a skill, explore Education. If you need to hire, Career is another starting point.", output: "A stronger team", detail: "Your next need determines your next platform. There is no required sequence.", tags: ["Team learning", "Career", "Continued growth"] }
    ] },
    kids: { name: "Help my child explore", goal: "I want my child to learn by creating.", steps: [
      { id: "kids", verb: "Discover", title: "Let curiosity choose the beginning.", text: "Explore coding, English, stories, and creative missions designed around young learners.", output: "A new interest", detail: "A question worth exploring. A small challenge worth trying.", tags: ["Coding", "English", "Stories"] },
      { id: "kids", verb: "Try", title: "Turn a question into a mission.", text: "A clear, manageable activity gives children something to try, change, and understand.", output: "A small discovery", detail: "Learning grows through practice and experimentation.", tags: ["Missions", "Practice", "Exploration"] },
      { id: "kids", verb: "Create", title: "Make something to be proud of.", text: "Explore projects that help children express an idea and build confidence. Parents have their own place to start.", output: "An original creation", detail: "A dedicated learning journey for children, with no work or earnings pathway.", tags: ["Projects", "Creativity", "Confidence"] }
    ] }
  },
  ar: {
    grow: { name: "أطوّر مستقبلي", goal: "أريد بدء مسار في تحليل البيانات.", steps: [
      { id: "education", verb: "تعلّم", title: "امنح طموحك مهارة عملية.", text: "استكشف مسارًا للتعلّم، وتدرّب على الأساسيات، وحوّل الفكرة إلى شيء تستطيع شرحه وتطبيقه.", output: "مشروع تطبيقي", detail: "تحليل بسيط ونتيجة واضحة ودليل على ما تعلّمته.", tags: ["مسارات تعلّم", "ممارسة", "ملاحظات"] },
      { id: "career", verb: "تطوّر", title: "اجعل تقدّمك واضحًا.", text: "استعد لعرض مهاراتك. استكشف اتجاهك المهني، وطوّر سيرتك الذاتية، وتدرّب على المقابلات.", output: "عرض أفضل لخبرتك", detail: "اربط ما تستطيع فعله بالفرص التي تريد استكشافها.", tags: ["سيرة ذاتية", "تدريب المقابلات", "اتجاه مهني"] },
      { id: "freelancing", verb: "اكسب", title: "اختر الطريقة التي تناسبك للعمل.", text: "استكشف العمل المستقل، أو تابع البحث عن الفرص الوظيفية في منصة المسار المهني. أنت تختار الخطوة التالية.", output: "فرصتك التالية", detail: "وظيفة أو عمل مستقل: طريقان مختلفان للاستفادة من مهاراتك.", tags: ["عمل مستقل", "خبرات", "فرص"] }
    ] },
    project: { name: "أنجز مشروعًا", goal: "أحتاج إلى الخبرة المناسبة لمشروعي.", steps: [
      { id: "freelancing", verb: "حدّد", title: "ابدأ بالنتيجة التي تحتاجها.", text: "وضّح المخرج المطلوب والمهارات اللازمة وما الذي يعنيه إنجاز المشروع بنجاح.", output: "وصف أوضح للمشروع", detail: "النتيجة المحددة تساعدك على العثور على الخبرة المناسبة.", tags: ["خدمات", "حلول", "احتياجات المشروع"] },
      { id: "freelancing", verb: "تواصل", title: "اعثر على الخبرة المناسبة.", text: "استكشف المتخصصين أو الخدمات أو الفرق وفقًا للعمل الذي تريد إنجازه.", output: "متخصص مناسب", detail: "اختر نوع الدعم الذي يحتاجه مشروعك.", tags: ["مواهب", "خبراء", "فرق"] },
      { id: "education", verb: "طوّر", title: "ابنِ قدرات لما يأتي بعد ذلك.", text: "إذا احتاج فريقك تطوير مهارة، استكشف التعليم. وإذا احتجت إلى التوظيف، فالمسار المهني نقطة بداية أخرى.", output: "فريق أكثر قدرة", detail: "احتياجك التالي يحدد المنصة المناسبة؛ لا يوجد ترتيب إلزامي.", tags: ["تعلّم للفريق", "مسار مهني", "تطوّر مستمر"] }
    ] },
    kids: { name: "أساعد طفلي على الاستكشاف", goal: "أريد لطفلي أن يتعلّم بالإبداع.", steps: [
      { id: "kids", verb: "اكتشف", title: "دع الفضول يحدد البداية.", text: "استكشف البرمجة والإنجليزية والقصص والمهام الإبداعية التي تتمحور حول المتعلم الصغير.", output: "اهتمام جديد", detail: "سؤال يستحق الاستكشاف وتحدٍّ صغير يستحق التجربة.", tags: ["برمجة", "إنجليزية", "قصص"] },
      { id: "kids", verb: "جرّب", title: "حوّل السؤال إلى مهمة.", text: "نشاط واضح ومناسب يمنح الطفل مساحة للمحاولة والتغيير والفهم.", output: "اكتشاف صغير", detail: "ينمو التعلّم بالممارسة والتجربة.", tags: ["مهام", "ممارسة", "استكشاف"] },
      { id: "kids", verb: "ابتكر", title: "اصنع شيئًا تفخر به.", text: "استكشف مشروعات تساعد الأطفال على التعبير عن أفكارهم وبناء الثقة. ولأولياء الأمور نقطة بداية خاصة.", output: "إبداع من صنعه", detail: "رحلة مخصصة لتعلّم الأطفال، مستقلة عن مسارات العمل والكسب.", tags: ["مشروعات", "إبداع", "ثقة"] }
    ] }
  }
} as const;
type JourneyKey = "grow" | "project" | "kids";

export function ConnectedJourney({ locale, onChoose }: { locale: Locale; onChoose?: (id: ProductId) => void }) {
  const ar = locale === "ar";
  const [scenario, setScenario] = useState<JourneyKey>("grow");
  const [active, setActive] = useState(0);
  const story = journey[locale][scenario];
  const root = useRef<HTMLDivElement>(null);
  const manualUntil = useRef(0);
  useEffect(() => {
    if (!root.current || !window.matchMedia("(min-width: 900px)").matches) return;
    const observer = new IntersectionObserver(entries => {
      if (Date.now() < manualUntil.current) return;
      const visible = entries.filter(e => e.isIntersecting).sort((a,b) => b.intersectionRatio-a.intersectionRatio)[0];
      if (visible) setActive(Number((visible.target as HTMLElement).dataset.step));
    }, { rootMargin: "-25% 0px -35% 0px", threshold: [0, .3, .6] });
    root.current.querySelectorAll("[data-step]").forEach(el => observer.observe(el));
    return () => observer.disconnect();
  }, [scenario]);
  const item = story.steps[active];
  const Icon = icons[item.id];
  return <section className="connected-section section-shell" id="ecosystem" aria-labelledby="journey-title">
    <div className="section-heading"><span>{ar ? "المنظومة المتصلة" : "THE CONNECTED ECOSYSTEM"}</span><h2 id="journey-title">{ar ? <>هدفك واحد.<br/><em>وطرق التقدّم مترابطة.</em></> : <>One goal.<br/><em>Connected ways forward.</em></>}</h2><p>{ar ? "ابدأ من احتياجك الآن. واكتشف كيف يمكن أن تساعدك تجربة أخرى عندما تتغير خطوتك التالية." : "Start with what you need now. Discover how another experience can help when your next step changes."}</p></div>
    <div className="scenario-picker" role="group" aria-label={ar ? "اختر مثال رحلة" : "Choose a journey example"}>{(["grow","project","kids"] as JourneyKey[]).map((key,i) => { const I=[UserRound,Blocks,Baby][i]; return <button key={key} aria-pressed={key===scenario} onClick={()=>{setScenario(key);setActive(0);manualUntil.current=Date.now()+1500;onChoose?.(key === "grow" ? "education" : key === "project" ? "freelancing" : "kids");}}><I size={18}/>{journey[locale][key].name}</button>; })}</div>
    <div className="journey-layout" ref={root}>
      <div className="journey-sticky"><div className="journey-screen">
        <div className="journey-screen-top"><span><Compass size={18}/>{ar ? "رحلة ممكنة" : "A POSSIBLE JOURNEY"}</span><span>0{active+1} / 03</span></div>
        <div className="goal-ticket"><span>{ar ? "الهدف" : "THE GOAL"}</span><h3>{story.goal}</h3></div>
        <div className="journey-progress" style={{ "--journey-p": active / Math.max(story.steps.length - 1, 1) } as CSSProperties} aria-label={ar ? "مراحل المثال" : "Example stages"}>{story.steps.map((s,i)=><button key={i} aria-pressed={active===i} onClick={()=>{manualUntil.current=Date.now()+30000;setActive(i);}}><span>{i<active ? <Check size={14}/> : `0${i+1}`}</span>{s.verb}</button>)}</div>
        <div className="journey-output" key={`${scenario}-${active}`}><div className="output-icon"><Icon size={28}/></div><span className="eyebrow">{names[locale][item.id]}</span><h3>{item.output}</h3><p>{item.detail}</p><div className="feature-tags">{item.tags.map(t=><span key={t}>{t}</span>)}</div></div>
        <div className="journey-screen-bottom"><span>{ar ? "أنت تختار نقطة البداية" : "YOUR STARTING POINT. YOUR CHOICE."}</span><Layers size={18}/></div>
      </div><p className="journey-caption">{ar ? "مثال توضيحي للرحلة. لا يعني نقل بياناتك تلقائيًا بين المنصات." : "An illustrative journey. Your data is not automatically transferred between platforms."}</p></div>
      <div className="journey-chapters">{story.steps.map((s,i)=><article className={active===i ? "chapter is-current" : "chapter"} key={`${scenario}-${i}`} data-step={i}><span className="chapter-number">0{i+1} / {s.verb}</span><h3>{s.title}</h3><p>{s.text}</p><Destination id={s.id} locale={locale} goal/>{i===2&&scenario==="grow"&&<a className="text-link" href={handoffUrl("career", { lang: locale })} target="_blank" rel="noreferrer">{ar ? "أو استكشف الفرص الوظيفية" : "Or explore job opportunities"}</a>}{i===2&&scenario==="kids"&&<Link className="text-link" href="/kids">{ar ? "معلومات لأولياء الأمور" : "For parents"}</Link>}</article>)}</div>
    </div>
  </section>;
}

function LearningDemo({ ar }: { ar: boolean }) {
  const [answer,setAnswer]=useState<number|null>(null);
  return <div className="demo learning-demo"><div className="demo-toolbar"><BookOpen size={18}/><span>{ar ? "جرّب فكرة صغيرة" : "TRY A SMALL IDEA"}</span><span className="demo-badge">{ar ? "مثال تفاعلي" : "Interactive example"}</span></div><div className="demo-content"><span className="eyebrow">{ar ? "التفكير بالبيانات" : "THINKING WITH DATA"}</span><h3>{ar ? "ماذا تخبرك هذه الأرقام؟" : "What do these numbers tell you?"}</h3><p>{ar ? "عدد مشروعات التعلّم المكتملة في ثلاثة أسابيع:" : "Learning projects completed over three weeks:"}</p><div className="demo-bars" aria-label={ar ? "الأسبوع الأول 4، الثاني 6، الثالث 9" : "Week one: 4, week two: 6, week three: 9"}>{[4,6,9].map((n,i)=><div key={n}><span>{n}</span><div style={{height:`${n*10}px`}}/><small>{ar ? `أسبوع ${i+1}` : `Week ${i+1}`}</small></div>)}</div><p className="demo-question">{ar ? "أي استنتاج تدعمه البيانات؟" : "Which conclusion does the data support?"}</p><div className="answer-options">{(ar ? ["الإنجاز يزداد كل أسبوع","كل مشروع يستغرق وقتًا أقل"] : ["More projects finish each week","Every project takes less time"]).map((s,i)=><button key={i} aria-pressed={answer===i} onClick={()=>setAnswer(i)}>{s}</button>)}</div><div className="demo-feedback" role="status">{answer===null ? (ar ? "اختر إجابة لتكتشف الفرق بين الملاحظة والافتراض." : "Choose an answer to separate an observation from an assumption.") : answer===0 ? (ar ? "صحيح. نرى عدد المشروعات يزداد، لكن لا توجد بيانات عن مدة كل مشروع." : "Exactly. Completed projects increase, but these numbers do not tell us how long each project took.") : (ar ? "جرّب مرة أخرى. الأرقام تعرض عدد المشروعات، ولا تعرض مدة إنجاز كل مشروع." : "Try again. The chart shows project counts, not the time each project took.")}</div></div></div>;
}

function CareerDemo({ ar }: { ar: boolean }) {
  const [mode,setMode]=useState("cv");
  return <div className="demo career-demo"><div className="demo-toolbar"><BriefcaseBusiness size={18}/><span>{ar ? "الاستعداد للفرصة" : "PREPARE FOR THE OPPORTUNITY"}</span><span className="demo-badge">{ar ? "مثال توضيحي" : "Illustrative example"}</span></div><div className="demo-content"><div className="segmented" role="group" aria-label={ar ? "مثال الاستعداد" : "Preparation example"}><button aria-pressed={mode==="cv"} onClick={()=>setMode("cv")}><FileText size={16}/>{ar ? "السيرة الذاتية" : "CV story"}</button><button aria-pressed={mode==="interview"} onClick={()=>setMode("interview")}><MessageSquare size={16}/>{ar ? "المقابلة" : "Interview"}</button></div><div key={mode} className="career-example"><span className="eyebrow">{ar ? "من كلام عام إلى دليل واضح" : "FROM A CLAIM TO A CLEAR EXAMPLE"}</span><div className="before-example"><span>{ar ? "البداية" : "BEFORE"}</span><p>{mode==="cv" ? (ar ? "أجيد تحليل البيانات." : "I am good at data analysis.") : (ar ? "أنا شخص يحل المشكلات." : "I am a problem solver.")}</p></div><div className="after-example"><CheckCircle2 size={22}/><div><span>{ar ? "اجعلها أكثر تحديدًا" : "MAKE IT SPECIFIC"}</span><p>{mode==="cv" ? (ar ? "حلّلت بيانات مشروع تعليمي، وحددت اتجاهًا، وقدّمت النتائج في لوحة واضحة." : "Analysed a learning-project dataset, identified a trend, and presented the findings in a clear dashboard.") : (ar ? "اشرح الموقف، ثم الإجراء الذي اتخذته، وما تعلمته من النتيجة." : "Describe the situation, the action you took, and what you learned from the result.")}</p></div></div><p className="demo-note">{ar ? "استخدم خبرتك الحقيقية؛ لا تضف نتائج أو أرقامًا لم تحققها." : "Use your own experience. Include only results you can support."}</p></div></div></div>;
}

function FreelanceDemo({ ar, client }: { ar: boolean; client: boolean }) {
  const steps=client ? (ar ? ["النتيجة المطلوبة","الخبرة المناسبة","نطاق واضح للمشروع"] : ["The outcome you need","The expertise it takes","A clear project scope"]) : (ar ? ["خبرتك وتخصصك","نماذج من عملك","فرص تناسب مهاراتك"] : ["Your specialist skill","Evidence of your work","Relevant opportunities"]);
  return <div className="demo freelance-demo"><div className="demo-toolbar"><Blocks size={18}/><span>{ar ? "من الاحتياج إلى العمل" : "FROM A NEED TO REAL WORK"}</span><span className="demo-badge">{ar ? "مثال توضيحي" : "Illustrative example"}</span></div><div className="demo-content" key={String(client)}><span className="eyebrow">{client ? (ar ? "أحتاج إلى متخصص" : "I NEED EXPERTISE") : (ar ? "أريد تقديم خبرتي" : "I HAVE EXPERTISE")}</span><h3>{client ? (ar ? "لوحة بيانات لمشروعي." : "A dashboard for my project.") : (ar ? "أحوّل البيانات إلى رؤى مفهومة." : "I turn data into a clear story.")}</h3><div className="brief-sheet">{steps.map((s,i)=><div key={s}><span>0{i+1}</span><b>{s}</b><Check size={18}/></div>)}</div><p className="demo-note">{client ? (ar ? "حدّد المخرجات قبل اختيار الخدمة أو الفريق." : "Define what you need before choosing a service or team.") : (ar ? "اجعل نماذج أعمالك توضح ما تستطيع تقديمه." : "Let your work show the value you can bring.")}</p></div></div>;
}

function KidsDemo({ ar }: { ar: boolean }) {
  const [picked,setPicked]=useState<number|null>(null);
  return <div className="demo kids-demo"><div className="demo-toolbar"><Code2 size={18}/><span>{ar ? "مهمة الفضول" : "THE CURIOSITY MISSION"}</span><span className="demo-badge">{ar ? "جرّب هنا" : "Try it here"}</span></div><div className="demo-content"><span className="eyebrow">{ar ? "فكّر مثل مبرمج" : "THINK LIKE A CODER"}</span><h3>{ar ? "كيف ترسم مربعًا؟" : "How would you draw a square?"}</h3><p>{ar ? "نتحرك خطوة ثم نستدير ربع دورة. كم مرة نكرر ذلك؟" : "Move forward, then turn a quarter turn. How many times should we repeat?"}</p><div className="code-instruction"><Code2 size={22}/><span>{ar ? "تحرّك · استدر · كرّر" : "MOVE · TURN · REPEAT"}</span></div><div className="kids-choices" role="group" aria-label={ar ? "عدد مرات التكرار" : "Number of repetitions"}>{[3,4,5].map(n=><button key={n} aria-pressed={picked===n} onClick={()=>setPicked(n)}>{n}</button>)}</div><div className="demo-feedback" role="status">{picked===null ? (ar ? "اختر رقمًا واكتشف الإجابة." : "Pick a number and explore the idea.") : picked===4 ? (ar ? "أحسنت! أربع خطوات وأربع استدارات تصنع مربعًا. هذا هو التكرار في البرمجة." : "You got it! Four moves and four turns make a square. That is a loop in coding.") : (ar ? "المربع له أربعة أضلاع. حاول بعدد يوصلك إلى نقطة البداية." : "A square has four sides. Try the number that brings you back to the start.")}</div></div></div>;
}

function PlatformChapter({ id, locale, title, description, children, extra }: { id: ProductId; locale: Locale; title: string; description: string; children: ReactNode; extra?: ReactNode }) {
  const ar=locale==="ar"; const p=getProduct(id); const Icon=icons[id];
  return <section id={`platform-${id}`} className={`platform-chapter section-shell ${id}`}><div className="platform-copy"><span className="platform-label"><Icon size={22}/><bdi>USAM</bdi> {names[locale][id]}</span><h2>{title}</h2><p>{description}</p>{extra}<Destination id={id} locale={locale}/><details className="platform-features"><summary>{ar ? "اكتشف ما تتضمنه المنصة" : "What you can explore"}<Plus size={17}/></summary><ul>{(ar ? p.arabicFeatures : p.features).map(f=><li key={f}><Check size={16}/>{f}</li>)}</ul></details></div>{children}</section>;
}

/** Five questions from the same list as /faq: order, the guide, real jobs, children, prices. */
const HOME_FAQ = [2, 3, 6, 11, 14];
export function homeFaq<T>(items: T[]): T[] {
  return items.length > 14 ? HOME_FAQ.map((i) => items[i]) : items.slice(0, 5);
}

export function ResearchLanding({ locale, onGuide, hero, faq }: { locale: Locale; onGuide: () => void; hero: ReactNode; faq: { title: string; body: string }[] }) {
  const ar=locale==="ar";
  const t=homeCopy[locale];
  const [client,setClient]=useState(false);
  const [chosen,setChosen]=useState<ProductId|null>(null);
  const [toolFlags,setToolFlags]=useState<Record<string,boolean>>({});
  useEffect(()=>{void fetch("/api/v1/flags").then(r=>r.json() as Promise<{data?:{flags?:Record<string,boolean>}}>).then((j)=>setToolFlags(j.data?.flags??{})).catch(()=>{});},[]);
  return <main id="main-content" tabIndex={-1} className="research-home">{hero}
    <section className="free-tool-links section-shell" aria-labelledby="free-tools-title"><span className="eyebrow">{locale === "ar" ? "أدوات مجانية" : "FREE TOOLS"}</span><h2 id="free-tools-title">{locale === "ar" ? "خطوة مفيدة قبل التسجيل." : "A useful step before sign-up."}</h2><div className="tool-grid">{toolFlags.goal_finder!==false&&<Link className="tool-card" href="/start">{locale === "ar" ? "اعثر على مسارك" : "Find your path"}</Link>}{toolFlags.free_task!==false&&<Link className="tool-card" href="/try">{locale === "ar" ? "أنجز مهمة" : "Finish one task"}</Link>}{toolFlags.offer_check!==false&&<Link className="tool-card" href="/offer-check">{locale === "ar" ? "افحص عرض عمل" : "Check an offer"}</Link>}</div></section>
    <ConnectedJourney locale={locale} onChoose={setChosen}/>
    <div className="platforms-intro section-shell"><span className="eyebrow">{t.products.eyebrow}</span><h2>{t.products.title}</h2><p>{t.products.text}</p></div>
    <ProductChapters locale={locale}>
    <PlatformChapter id="education" locale={locale} title={ar?"لا تكتفِ بمعرفة الفكرة. جرّبها.":"Don’t just understand it. Put it to work."} description={ar?"مسارات تعلّم وممارسة ومحاكاة تساعدك على تحويل المعرفة إلى مهارة. ابدأ بفكرة صغيرة، ثم ابنِ عليها.":"Learning paths, practice, and simulations help turn knowledge into a skill. Start with one idea, then build on it."}><LearningDemo ar={ar}/></PlatformChapter>
    <PlatformChapter id="career" locale={locale} title={ar?"خطوتك المهنية تبدأ باستعداد أفضل.":"Your next move starts before the application."} description={ar?"استكشف اتجاهك المهني، وطوّر سيرتك الذاتية، وتدرّب على المقابلات، ثم ابحث عن الفرص المناسبة.":"Explore your career direction, strengthen your CV, practise interviews, and discover opportunities that fit your next move."}><CareerDemo ar={ar}/></PlatformChapter>
    <PlatformChapter id="freelancing" locale={locale} title={client?(ar?"الخبرة المناسبة. للنتيجة التي تحتاجها.":"The right expertise. For the result you need."):(ar?"امنح خبرتك مساحة للعمل.":"Give your expertise a place to work.")} description={client?(ar?"استكشف المواهب والخدمات والفرق المتخصصة بحسب ما تريد إنجازه.":"Explore talent, services, and specialist teams around the work you need to accomplish."):(ar?"استكشف منصة العمل الحر واعرض خبرتك من خلال عمل يوضح ما تستطيع تقديمه.":"Explore independent work and make your expertise understandable through evidence of what you can do.")} extra={<div className="segmented freelance-roles" role="group" aria-label={ar?"دورك في العمل الحر":"Your freelancing role"}><button aria-pressed={!client} onClick={()=>setClient(false)}>{ar?"أقدّم خبرتي":"I offer expertise"}</button><button aria-pressed={client} onClick={()=>setClient(true)}>{ar?"أحتاج إلى متخصص":"I need expertise"}</button></div>}><FreelanceDemo ar={ar} client={client}/></PlatformChapter>
    <PlatformChapter id="kids" locale={locale} title={ar?"فضول صغير. واحتمالات كبيرة.":"Little questions. Big possibilities."} description={ar?"مهام وقصص وبرمجة وإنجليزية ومشروعات للأعمار من 7 إلى 15 سنة. عالم خاص ليكتشف الأطفال أفكارهم ويجرّبوها.":"Missions, stories, coding, English, and projects for ages 7–15. A dedicated world for children to explore and create."} extra={<Link className="text-link" href="/kids">{ar?"تعرّف على تجربة الأطفال وأولياء الأمور":"Explore the Kids & Parents experience"}</Link>}><KidsDemo ar={ar}/></PlatformChapter>
    <PlatformChapter id="languages" locale={locale} title={t.languages.title} description={t.languages.text}><LanguagesDemo locale={locale}/></PlatformChapter>
    <PlatformChapter id="communities" locale={locale} title={t.communities.title} description={t.communities.text}><CommunitiesDemo locale={locale}/></PlatformChapter>
    </ProductChapters>
    <section className="packages-section plans-row section-shell" id="packages" aria-labelledby="plans-title"><div><span className="eyebrow">{t.plans.eyebrow}</span><h2 id="plans-title">{t.plans.title}</h2><p>{t.plans.text}</p></div><Link className="primary-button" href="/pricing">{t.plans.cta}</Link></section>
    <section className="clarity-section section-shell"><div><ShieldCheck size={28}/><span className="eyebrow">{ar?"قبل أن تبدأ":"BEFORE YOU BEGIN"}</span><h2>{ar?"وضوح من أول خطوة.":"Clarity from the first step."}</h2><p>{ar?"كل منصة لها تجربتها وشروطها. تستطيع الاستكشاف مباشرة أو طلب المساعدة في الاختيار.":"Each platform has its own experience and terms. Explore directly, or get help choosing where to begin."}</p><Link className="text-link" href="/trust">{ar?"تعرّف على نهج يوزام":"Learn about USAM’s approach"}</Link></div><div className="home-faq">{homeFaq(faq).map(({title,body})=><details key={title}><summary>{title}<Plus size={18}/></summary><p>{body}</p></details>)}</div></section>
    <section className="finish-section section-shell"><div><span className="eyebrow">{ar?"خطوتك التالية":"YOUR NEXT STEP"}</span><h2>{ar?<>ابدأ من مكانك.<br/><em>وتقدّم بطريقتك.</em></>:<>Start where you are.<br/><em>Go where you want.</em></>}</h2><p>{chosen ? (ar?`استكشفت مسارًا يبدأ من ${names.ar[chosen]}. يمكنك المتابعة أو اختيار بداية أخرى.`:`You explored a journey starting with ${names.en[chosen]}. Continue, or choose another starting point.`):(ar?"لا تحتاج أن تعرف الطريق كله. فقط اختر أول خطوة.":"You don’t need to know the whole path. Just choose the first step.")}</p><div className="finish-actions">{chosen?<Destination id={chosen} locale={locale} goal/>:<button className="primary-button" onClick={onGuide}><Compass size={18}/>{ar?"اعثر على بدايتي":"Find my starting point"}</button>}<button className="quiet-button" onClick={onGuide}>{ar?"صف ما تحتاجه":"Describe what you need"}</button></div></div></section>
  </main>;
}

/** The goal box: ready choices, a text box and the suggested product. Used in the drawer and on /guide, so both give the same answer. */
export function GuideBox({ locale, fieldId }: { locale: Locale; fieldId: string }) {
  const ar=locale==="ar";
  const [message,setMessage]=useState("");
  const [result,setResult]=useState<GuideIntent|null>(null);
  const [error,setError]=useState(false);
  const resultRef=useRef<HTMLDivElement>(null);
  const options=[{id:"education",text:ar?"أتعلم مهارة":"Learn a skill",I:BookOpen},{id:"career",text:ar?"أستعد لوظيفة":"Prepare for a job",I:BriefcaseBusiness},{id:"freelancing",text:ar?"أعمل كمستقل":"Offer my expertise",I:UserRound},{id:"freelancing",text:ar?"أحتاج إلى متخصص":"Find project expertise",I:Blocks},{id:"kids",text:ar?"أبحث لطفلي":"Explore for my child",I:Baby},{id:"languages",text:ar?"أتحدث لغة":"Speak a language",I:Languages},{id:"communities",text:ar?"أتعرف على زملاء وأصحاب عمل":"Meet peers and employers",I:Users}] as const;
  function submit(){ if(!message.trim()){setError(true);return;} setError(false);setResult(resolveGuideIntent(message)); }
  useEffect(()=>{if(result)resultRef.current?.focus();},[result]);
  const product=result&&!["clarify","unknown"].includes(result)?getProduct(result as ProductId):null;
  return <><div className="guide-options">{options.map(({id,text,I},i)=><button key={i} onClick={()=>{setMessage(text);setResult(id);setError(false);}}><I size={18}/>{text}</button>)}</div><form className="guide-form" onSubmit={e=>{e.preventDefault();submit();}}><label htmlFor={fieldId}>{ar?"أو أخبرنا بما تحتاجه":"Or tell us what you need"}</label><textarea id={fieldId} value={message} onChange={e=>{setMessage(e.target.value);setResult(null);setError(false);}} rows={3} maxLength={800} aria-invalid={error} aria-describedby={error?`${fieldId}-error`:undefined} placeholder={ar?"أريد تعلّم مهارة تساعدني في تغيير مجال عملي…":"I want to learn a skill for a career change…"}/>{error&&<p id={`${fieldId}-error`} role="alert">{ar?"اكتب هدفك أو اختر أحد الخيارات.":"Write a goal or choose one of the options."}</p>}<button className="primary-button" type="submit"><Compass size={17}/>{ar?"اعثر على البداية المناسبة":"Find a starting point"}</button></form>{result&&<div ref={resultRef} tabIndex={-1} className="guide-answer" aria-live="polite">{product?<><span className="eyebrow">{ar?"نقطة بداية مقترحة":"A SUGGESTED STARTING POINT"}</span><h3>{names[locale][product.id]}</h3><p>{ar?{education:"لأن هدفك يتعلق بتطوير المعرفة أو ممارسة مهارة.",career:"لأنك تبحث عن استعداد مهني أو فرصة وظيفية.",freelancing:"لأن احتياجك يتعلق بخبرة مستقلة أو تنفيذ مشروع.",kids:"لأنك تبحث عن تجربة مناسبة لتعلّم الأطفال واستكشافهم.",languages:"لأن هدفك يتعلق بتعلّم لغة والتحدث بها.",communities:"لأنك تريد التعرف على زملاء أو أصحاب عمل أو عملاء."}[product.id]:{education:"Your goal involves learning or practising a skill.",career:"Your goal involves career preparation or job opportunities.",freelancing:"Your goal involves independent expertise or a project.",kids:"You’re exploring a dedicated learning experience for a child.",languages:"Your goal involves learning and speaking a language.",communities:"You want to meet peers, employers or clients."}[product.id]}</p><Destination id={product.id} locale={locale} goal/><small>{ar?"ستفتح المنصة في تبويب جديد. رسالتك لا تنتقل إليها تلقائيًا.":"The platform opens in a new tab. Your message is not automatically transferred."}</small></>:<><h3>{result==="clarify"?(ar?"ما الذي تحتاجه أولًا؟":"What do you need first?"):(ar?"لنحدّد هدفك بشكل أوضح.":"Let’s make your goal a little clearer.")}</h3><p>{ar?"اختر الأقرب لاحتياجك الحالي؛ تستطيع تغيير المسار في أي وقت.":"Choose the closest match for your immediate need. You can change direction at any time."}</p><div className="guide-options">{options.map(({id,text,I},i)=><button key={i} onClick={()=>setResult(id)}><I size={17}/>{text}</button>)}</div></>}<button className="text-link reset-guide" onClick={()=>{setMessage("");setResult(null);document.getElementById(fieldId)?.focus();}}><RotateCcw size={14}/>{ar?"غيّر الهدف":"Change my goal"}</button></div>}</>;
}

export function GuideConnector({ locale, theme, open, setOpen }: { locale: Locale; theme: "light"|"dark"; open: boolean; setOpen: (v:boolean)=>void }) {
  const ar=locale==="ar";
  const returnFocus=useRef<HTMLElement|null>(null);
  const dialogRef=useRef<HTMLDivElement>(null);
  // Plain <a> is intentional for navigation here (see nav-link.tsx): next/link
  // did not navigate reliably on this deployment.
  // eslint-disable-next-line @next/next/no-html-link-for-pages
  return <><button className="ai-connector" onClick={()=>setOpen(true)} aria-haspopup="dialog"><Bot size={20}/><span>{ar?"اسأل يوزام":"Ask USAM"}</span></button><Dialog open={open} onOpenChange={setOpen}><DialogContent sidePanel ref={dialogRef} tabIndex={-1} showCloseButton={false} dir={ar?"rtl":"ltr"} className={`usam-app theme-${theme} locale-${locale} guide-dialog guide-drawer`} onOpenAutoFocus={e=>{e.preventDefault();returnFocus.current=document.activeElement as HTMLElement;if(dialogRef.current){dialogRef.current.querySelector(".guide-drawer-body")?.scrollTo(0,0);dialogRef.current.focus({preventScroll:true});}}} onCloseAutoFocus={e=>{e.preventDefault();returnFocus.current?.focus({preventScroll:true});}}><div className="guide-dialog-head"><span className="eyebrow"><Compass size={18}/>{ar?"دليل يوزام":"USAM GUIDE"}</span><button className="icon-button" onClick={()=>setOpen(false)} aria-label={ar?"إغلاق الدليل":"Close guide"}><X size={20}/></button></div><div className="guide-drawer-body"><DialogTitle className="guide-title">{ar?"ما الذي تريد الوصول إليه؟":"What would you like to achieve?"}</DialogTitle><DialogDescription className="guide-description">{ar?"اختر بداية أو صف هدفك بكلماتك. سنساعدك على اختيار المنصة المناسبة.":"Choose a starting point or describe your goal. We’ll help you find a relevant platform."}</DialogDescription><GuideBox locale={locale} fieldId="usam-goal"/><p className="guide-footnote">{ar?"دليل لاختيار المنصة، وليس محادثة ذكاء اصطناعي حية. يطابق الكلمات التي تكتبها مع منتج ولا يكتب إجابات. المساعدة المتخصصة متاحة داخل المنتجات بحسب خدماتها.":"A platform-finding guide, not a live AI conversation. It matches the words you type to a product and does not write answers. Explore specialist assistance inside each product."} <a href="/ai-use" style={{color:"inherit",textDecoration:"underline"}}>{locale==="ar"?"الذكاء الاصطناعي والبيانات":"AI & Data Use"}</a></p></div></DialogContent></Dialog></>;
}
