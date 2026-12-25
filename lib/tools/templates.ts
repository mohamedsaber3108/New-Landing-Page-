// Phase 7.6: safe UTF-8 BOM CSV templates. Formula-like cells get a leading apostrophe.
export type TemplateId = "tracker" | "budget" | "first90";
export const TEMPLATE_ROWS: Record<TemplateId, string[][]> = {
  tracker: [["Company","Role","Date","Status","Next step"],["","","","",""]],
  budget: [["Item","Planned","Actual","Note"],["Income","","",""],["Housing","","",""],["Transport","","",""]],
  first90: [["Day","Goal","Action","Done"],["1","Understand the role","Meet the team",""],["30","Learn the work","Ask for feedback",""],["90","Show progress","Review the next step",""]],
};
const safe = (v: string) => /^[=+\-@]/.test(v) ? `'${v}` : v;
export function templateCsv(id: TemplateId): string { return "\uFEFF" + TEMPLATE_ROWS[id].map((row) => row.map((v) => `"${safe(v).replaceAll('"','""')}"`).join(",")).join("\r\n") + "\r\n"; }
