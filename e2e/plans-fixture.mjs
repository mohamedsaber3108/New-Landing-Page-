// A small plans catalogue for the browser tests of /admin/plans. Invented numbers, not USAM prices.
const both = (en, ar) => ({ en, ar });
const plan = (id, name, month, egp) => ({
  id, name, summary: both("For tests.", "للاختبار."), button: null, visible: true, countries: "all", highlight: false, offer: null,
  price: { usd: { month, year: month * 10 }, egp: { month: egp, year: egp * 10 } },
});
const feature = (id, label, free, pro, status = "live") => ({ id, label, values: { free, pro }, visible: true, status, evidence: status === "live" ? "/docs/education" : "" });

export const catalogue = () => ({
  schemaVersion: 1, settings: { defaultRegion: "US", showPerDay: false },
  products: [{
    id: "education", name: both("Education", "التعليم"), visible: true, pricesPublic: false, cta: "open_product", pricingUrl: null, siteCheck: null,
    plans: [plan("free", both("Free", "مجاني"), 0, 0), plan("pro", both("Pro", "برو"), 1100, 11000)],
    features: [
      feature("courses", both("Courses each month", "الكورسات كل شهر"), 0, 2),
      feature("notes", both("Lesson notes", "ملاحظات الدرس"), true, true),
      feature("review", both("Project review", "مراجعة المشروع"), false, both("Two rounds", "جولتان"), "confirm"),
    ],
  }],
  singleCourse: { visible: false, levels: [{ id: "beginner", usd: 500, egp: 5000 }] },
  topUp: { visible: false, balance: "monthly_allowance", usd: null, egp: null },
  taxes: [], policyChecked: false, usedOffers: [],
});

export const pricingData = (content = catalogue(), revision = 1) => ({
  published: null, draft: { content, revision, updatedBy: "staff:1", updatedAt: "2026-12-20T10:00:00.000Z" },
  versions: [], changes: ["education: added"], warnings: [], buttonsChecked: false,
  preflight: { education: [{ id: "policy", ok: false }, { id: "features", ok: true }] },
});
export const fxData = () => ({ fresh: true, updatedAt: "2026-12-20T10:00:00.000Z", source: "open.er-api.com", count: 1, manual: [], attention: [], egpInfo: null, currencies: ["INR"] });
const egp = (amount) => ({ amount, currency: "EGP", approximate: false });
export const previewView = () => ({
  region: "EG", currency: "EGP", tax: { included: true, ratePercent: null }, showPerDay: false, courses: [], topUp: null,
  products: [{
    id: "education", name: "Education", cta: "open_product", pricingUrl: null, pricesPublic: false,
    plans: [{ id: "pro", name: "Pro", summary: "For tests.", button: null, highlight: false, price: { month: egp(110), year: egp(1100) }, before: null, offer: null }],
    features: [{ id: "courses", label: "Courses each month", values: { pro: "2" } }],
  }],
});
