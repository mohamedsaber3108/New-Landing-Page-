// Phase 7.1: fixed, code-only goal finder rules. No free text is stored or placed in URLs.
export type GoalAnswers = { goal: "learn" | "work" | "project" | "child"; situation: "new" | "some" | "experienced"; hours: "light" | "regular" | "deep"; deadline: "soon" | "later"; language: "basic" | "working" | "strong"; work: "job" | "independent" | "both"; forWhom: "me" | "team" | "child" };
export const GOAL_KEYS = ["goal","situation","hours","deadline","language","work","forWhom"] as const;
const valid = <K extends keyof GoalAnswers>(key: K, value: string): value is GoalAnswers[K] => {
  const values: Record<keyof GoalAnswers, readonly string[]> = {
    goal: ["learn","work","project","child"], situation: ["new","some","experienced"], hours: ["light","regular","deep"], deadline: ["soon","later"], language: ["basic","working","strong"], work: ["job","independent","both"], forWhom: ["me","team","child"],
  };
  return values[key].includes(value);
};
export function encodeAnswers(a: Partial<GoalAnswers>): string { return GOAL_KEYS.map((k) => a[k] && valid(k, a[k]) ? a[k] : "").join("."); }
export function decodeAnswers(code: string): Partial<GoalAnswers> { const parts = code.split("."); return Object.fromEntries(GOAL_KEYS.map((k,i) => [k, parts[i] && valid(k, parts[i]) ? parts[i] : undefined]).filter(([,v]) => v)) as Partial<GoalAnswers>; }
export type PathStep = { product: "education" | "career" | "freelancing" | "kids"; reason: "start" | "practice" | "work" | "project" | "mission" };
export type FinderResult = { steps: PathStep[]; today: "learn" | "cv" | "brief" | "mission"; plan: "free" | "regular" | "max" | "bundle" };
export function findPath(a: GoalAnswers): FinderResult {
  if (a.forWhom === "child" || a.goal === "child") return { steps: [{product:"kids",reason:"start"},{product:"kids",reason:"mission"},{product:"kids",reason:"project"}], today:"mission", plan:"free" };
  if (a.goal === "project" || a.work === "independent") return { steps: [{product:"freelancing",reason:"project"},{product:"education",reason:"practice"},{product:"freelancing",reason:"work"}], today:"brief", plan:a.hours === "deep" ? "regular" : "free" };
  if (a.work === "both") return { steps: [{product:"education",reason:"start"},{product:"career",reason:"practice"},{product:"freelancing",reason:"work"}], today:"learn", plan:"bundle" };
  return { steps: [{product:"education",reason:"start"},{product:"career",reason:"practice"},{product:"career",reason:"work"}], today:a.goal === "work" ? "cv" : "learn", plan:a.hours === "light" ? "free" : a.hours === "deep" ? "max" : "regular" };
}
export function safeAnswers(code: string): Partial<GoalAnswers> { return decodeAnswers(code); }
