// O19-L11 Policies screen, read part: route role checks, copy in both
// languages with matching keys, nav entry, no write controls.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { adminCopy } from "@/lib/admin/copy";
import { POLICY_TYPES } from "@/lib/legal/policies";
import { ROUTE_PERMISSIONS, roleHas } from "@/lib/api/staff-permissions";

const read = (p: string) => readFileSync(p, "utf8");

describe("admin policies screen (O19-L11)", () => {
  it("GET needs policies:view: Super Admin and Admin yes, Lead Inbox Agent no", () => {
    expect(ROUTE_PERMISSIONS["GET /api/v1/admin/policies"]).toBe("policies:view");
    expect(roleHas("super_admin", "policies:view")).toBe(true);
    expect(roleHas("admin", "policies:view")).toBe(true);
    expect(roleHas("lead_inbox_agent", "policies:view")).toBe(false);
  });

  it("EN and AR policies copy have the same keys", () => {
    const keys = (o: object) => Object.keys(o).sort();
    const en = adminCopy.en.policies;
    const ar = adminCopy.ar.policies;
    expect(keys(ar)).toEqual(keys(en));
    expect(keys(ar.types)).toEqual(keys(en.types));
    expect(keys(ar.approvals)).toEqual(keys(en.approvals));
    expect(keys(ar.languages)).toEqual(keys(en.languages));
  });

  it("copy has a label for every policy type and approval, in both languages", () => {
    for (const locale of ["en", "ar"] as const) {
      const p = adminCopy[locale].policies;
      expect(Object.keys(p.types).sort()).toEqual([...POLICY_TYPES].sort());
      expect(Object.keys(p.approvals).sort()).toEqual(["draft", "in_review", "published", "retired"]);
      expect(p.count(1)).toBeTruthy();
      expect(p.count(3)).toBeTruthy();
    }
    const a = adminCopy.ar.policies;
    for (const v of [a.tab, a.heading, a.intro, a.readOnly, a.notPublished, ...Object.values(a.types), ...Object.values(a.approvals)]) {
      expect(v).toMatch(/[\u0600-\u06ff]/);
    }
  });

  it("the Policies tab and screen are shown only with policies:view", () => {
    const src = read("components/admin/admin-app.tsx");
    expect(src).toContain('user.permissions.includes("policies:view") && (');
    expect(src).toContain('section === "policies" && user.permissions.includes("policies:view")');
    expect(src).toContain("<AdminPolicies");
    expect(src).toContain("t.policies.tab");
  });

  it("the screen has no write controls and only reads the list", () => {
    const src = read("components/admin/admin-policies.tsx");
    expect(src).toContain("/api/v1/admin/policies");
    expect(src).not.toMatch(/method:\s*"(POST|PUT|PATCH|DELETE)"/);
    expect(src).not.toMatch(/type="submit"|<input|<textarea/);
  });
});
