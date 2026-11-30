// LM-SHR-06: every consent purpose the code records is in the catalogue,
// and every catalogue purpose points at a published policy page.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CONSENT_PURPOSES, CONSENT_PURPOSE_KEYS, enquiryPurpose, isKnownConsentPurpose } from "@/lib/legal/consent-purposes";
import { POLICY_TYPES } from "@/lib/legal/policies";
import { ENQUIRY_KINDS } from "@/db/schema";

const src = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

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
    const literals = [
      ...src("lib/api/leads.ts").matchAll(/purpose: "([a-z_-]+)"/g),
      ...src("lib/consent-manager.ts").matchAll(/purpose: "([a-z_-]+)"/g),
    ].map((m) => m[1]);
    expect(literals.length).toBeGreaterThanOrEqual(2);
    for (const key of literals) expect(isKnownConsentPurpose(key)).toBe(true);
    // leads.ts builds the enquiry purpose from the kind; keep it in step.
    expect(src("lib/api/leads.ts")).toContain("const purpose = `${input.kind}_enquiry`;");
  });

  it("the doc lists every key", () => {
    const doc = src("docs/consent-purposes.md");
    for (const key of CONSENT_PURPOSE_KEYS) expect(doc).toContain(`| ${key} |`);
  });
});
