// LM-SHR-06: every consent purpose the code records is in the catalogue,
// and every catalogue purpose points at a published policy page.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CONSENT_PURPOSES, CONSENT_PURPOSE_KEYS, enquiryPurpose, isKnownConsentPurpose } from "@/lib/legal/consent-purposes";
import { POLICY_TYPES } from "@/lib/legal/policies";
import { ENQUIRY_KINDS } from "@/db/schema";

const ROOT = new URL("..", import.meta.url).pathname;
const src = (p: string) => readFileSync(join(ROOT, p), "utf8");
const EVENT_TYPES = ["terms_acceptance", "privacy_acknowledgement", "privacy_notice_presented", "marketing_consent", "cookie_choice"];

/** Every .ts/.tsx file under app/, lib/ and components/ that writes a consent event. */
function consentWriters(): string[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(join(ROOT, dir))) {
      const rel = `${dir}/${name}`;
      if (statSync(join(ROOT, rel)).isDirectory()) walk(rel);
      else if (/\.tsx?$/.test(name) && !rel.endsWith("lib/api/consent.ts") && !rel.endsWith("lib/legal/consent-purposes.ts")) {
        const text = src(rel);
        if (EVENT_TYPES.some((t) => text.includes(`"${t}"`))) out.push(rel);
      }
    }
  };
  for (const dir of ["app", "lib", "components"]) walk(dir);
  return out;
}

describe("consent purpose catalogue (LM-SHR-06)", () => {
  it("keys are unique", () => {
    expect(CONSENT_PURPOSE_KEYS.size).toBe(CONSENT_PURPOSES.length);
  });

  it("every purpose has a policy page and labels in both languages", () => {
    for (const p of CONSENT_PURPOSES) {
      expect(POLICY_TYPES).toContain(p.policy);
      expect(p.label.en.trim()).not.toBe("");
      expect(p.label.ar).toMatch(/[\u0600-\u06FF]/);
      expect(p.eventTypes.length).toBeGreaterThan(0);
    }
  });

  it("every enquiry kind has its purpose", () => {
    for (const kind of ENQUIRY_KINDS) expect(isKnownConsentPurpose(enquiryPurpose(kind))).toBe(true);
  });

  it("the purposes the code records are all in the catalogue", () => {
    const writers = consentWriters();
    expect(writers).toEqual(expect.arrayContaining(["lib/api/leads.ts", "lib/consent-manager.ts"]));
    const literals = writers.flatMap((f) => [...src(f).matchAll(/purpose: ["'`]([a-z_-]+)["'`]/g)].map((m) => m[1]));
    expect(literals.length).toBeGreaterThanOrEqual(2);
    for (const key of literals) expect(isKnownConsentPurpose(key)).toBe(true);
    // leads.ts builds the enquiry purpose from the kind; keep it in step.
    expect(src("lib/api/leads.ts")).toContain("const purpose = `${input.kind}_enquiry`;");
  });

  it("the doc lists every key", () => {
    const doc = src("docs/consent-purposes.md");
    for (const p of CONSENT_PURPOSES) {
      const row = doc.split("\n").find((l) => l.startsWith(`| ${p.key} |`));
      expect(row, p.key).toBeDefined();
      expect(row).toContain(`| /${p.policy} |`);
    }
  });
});
