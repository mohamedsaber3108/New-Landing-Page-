// Redesign P2.3: the Arabic admin has no English UI words, except product names, e-mails,
// URLs, IDs and codes. Every Arabic string in every admin copy file is checked with the same
// rule the public site uses (e2e/arabic-rule.mjs, plus the few admin-only names below).
import { describe, expect, it } from "vitest";
import { adminCopy } from "@/lib/admin/copy";
import { guardCopy } from "@/lib/admin/guard-copy";
import { paletteCopy } from "@/lib/admin/palette-copy";
import { shellCopy } from "@/lib/admin/shell-copy";
import { inviteCopy, reissueCopy, setupCopy } from "@/lib/admin/staff-invite-copy";
import { toastCopy } from "@/lib/admin/toast-copy";
import { plansCopy } from "@/lib/admin/plans-copy";
import { faqCopy, flagsCopy, productsCopy } from "@/lib/admin/screens-copy";
import { ALLOWED } from "../e2e/arabic-rule.mjs";

// Names that stay in Latin script inside Arabic admin text: key names and the file/format names staff meet.
const ADMIN_ALLOWED = [/\b(?:English|Ctrl|Cmd|Command|Mac|Enter|Escape|Esc|CSV|API|URL|PDF|JSON|HTTPS|https|TOTP|UTC|ID|QR|JavaScript)\b/g, /\b[A-Z]{5}-[A-Z]{5}\b/g, /[⌘]/g];

function leftover(text: string): boolean {
  let t = text;
  for (const re of [...ALLOWED, ...ADMIN_ALLOWED]) t = t.replace(re, " ");
  return /[A-Za-z]{2,}/.test(t);
}

const SAMPLE = ["سمير", "ar", "٣", "٢"];
function strings(value: unknown, path: string, out: { path: string; text: string }[]): void {
  if (typeof value === "string") out.push({ path, text: value });
  else if (typeof value === "function") {
    // Called with as many Arabic sample words (or a number, for counts) as it declares.
    const n = (value as (...a: unknown[]) => unknown).length;
    for (const sample of [SAMPLE[0], 2, "٣"]) {
      try {
        const r = (value as (...a: unknown[]) => unknown)(...Array(n).fill(sample));
        if (typeof r === "string") out.push({ path: `${path}()`, text: r });
      } catch { /* wrong argument shape: try the next */ }
    }
  } else if (Array.isArray(value)) value.forEach((v, i) => strings(v, `${path}[${i}]`, out));
  else if (value && typeof value === "object") for (const [k, v] of Object.entries(value)) strings(v, `${path}.${k}`, out);
}

describe("Arabic admin copy has no English words", () => {
  const files: Record<string, unknown> = {
    copy: adminCopy.ar, shell: shellCopy.ar, palette: paletteCopy.ar, guard: guardCopy.ar,
    plans: plansCopy.ar, products: productsCopy.ar, flags: flagsCopy.ar, faq: faqCopy.ar, invite: inviteCopy.ar, reissue: reissueCopy.ar, setup: setupCopy.ar, toast: toastCopy.ar,
  };
  for (const [name, value] of Object.entries(files)) {
    it(name, () => {
      const all: { path: string; text: string }[] = [];
      strings(value, name, all);
      expect(all.length).toBeGreaterThan(0);
      const bad = all.filter((s) => leftover(s.text)).map((s) => `${s.path}: ${s.text}`);
      if (bad.length) console.log("OFFENDERS\n" + bad.join("\n"));
      expect(bad).toEqual([]);
    });
  }
});
