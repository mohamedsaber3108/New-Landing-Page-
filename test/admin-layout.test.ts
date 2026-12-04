// LM-ADM-10c admin layout: nav groups per role, environment bar, dark block,
// logical CSS. Screen behaviour is covered in the e2e specs.

import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AdminApp } from "@/components/admin/admin-app";
import { SECTION_PERMISSION, adminCopy, adminEnvName, adminNavGroups } from "@/lib/admin/copy";
import { PERMISSIONS, ROLE_PERMISSIONS } from "@/lib/api/staff-permissions";
import type { Permission } from "@/lib/api/staff-permissions";

const css = readFileSync("app/admin/admin.css", "utf8");

describe("nav groups", () => {
  it("a role with every permission sees all nine sections in three groups", () => {
    expect(adminNavGroups(PERMISSIONS)).toEqual([
      { id: "work", sections: ["overview", "leads"] },
      { id: "people", sections: ["privacy", "consent", "staff"] },
      { id: "system", sections: ["outbox", "health", "audit", "policies"] },
    ]);
  });

  it("the lead inbox agent sees only Overview and Leads", () => {
    expect(adminNavGroups(ROLE_PERMISSIONS.lead_inbox_agent)).toEqual([{ id: "work", sections: ["overview", "leads"] }]);
  });

  it("Overview always shows, and a group with no visible section is dropped", () => {
    expect(adminNavGroups([])).toEqual([{ id: "work", sections: ["overview"] }]);
    expect(adminNavGroups(["audit:view"])).toEqual([
      { id: "work", sections: ["overview"] },
      { id: "system", sections: ["audit"] },
    ]);
  });

  it("every group has a heading in both languages", () => {
    for (const locale of ["en", "ar"] as const) {
      for (const id of ["work", "people", "system"] as const) expect(adminCopy[locale].tabs.groups[id]).toBeTruthy();
    }
    expect(adminCopy.ar.tabs.groups.work).toMatch(/[\u0600-\u06ff]/);
  });
});

describe("environment bar", () => {
  it("names the product and the environment as text, in both languages", () => {
    for (const locale of ["en", "ar"] as const) {
      const html = renderToStaticMarkup(createElement(AdminApp, { locale }));
      const t = adminCopy[locale].env;
      expect(html).toContain('class="admin-envbar"');
      expect(html).toContain(t.product);
      expect(html).toContain(t.names.test); // vitest runs with NODE_ENV=test
    }
    expect(adminCopy.en.env.product).toBe("USAM portal admin");
  });

  it("maps NODE_ENV to a known name", () => {
    expect(adminEnvName("production")).toBe("production");
    expect(adminEnvName("test")).toBe("test");
    expect(adminEnvName("development")).toBe("development");
    expect(adminEnvName(undefined)).toBe("development");
  });
});

describe("admin.css", () => {
  it("has a prefers-color-scheme dark block for the admin classes", () => {
    const start = css.indexOf("@media (prefers-color-scheme:dark)");
    expect(start).toBeGreaterThan(-1);
    const block = css.slice(start, css.indexOf("\n}\n", start));
    expect(block).toContain(".admin-app{");
    expect(block).toContain("--surface:#061f1d");
  });

  it("the new rules use logical properties only", () => {
    const start = css.indexOf("/* Nav groups and environment bar");
    const end = css.indexOf(".admin-filters{display:flex;");
    const part = css.slice(start, end);
    expect(part).toContain("margin-inline-end");
    expect(part).not.toContain("border-inline-end"); // no divider at a wrapped line end (PR 68 low 5)
    expect(part).not.toMatch(/(margin|padding|border)-(left|right)|[\s{;](left|right)\s*:|text-align\s*:\s*(left|right)/);
  });
});

// The tab map written out on purpose (PR 68 low 4): a change in lib/admin/copy.ts
// alone, or in one render guard in components/admin/admin-app.tsx alone, fails here.
const EXPECTED = {
  overview: null, leads: "leads:view", privacy: "privacy_requests:view", consent: "consent:view", staff: "staff:view",
  outbox: "outbox:view", health: "health:view", audit: "audit:view", policies: "policies:view",
} as const;
const TAB_PERMISSION: Record<string, string> = Object.fromEntries(
  Object.entries(EXPECTED).filter(([, p]) => p !== null).map(([s, p]) => [p, s]),
);
const shown = (p: readonly Permission[]) => adminNavGroups(p).flatMap((g) => g.sections);

describe("each tab keeps its own permission", () => {
  it("the exported map is exactly this table", () => {
    expect(SECTION_PERMISSION).toEqual(EXPECTED);
  });

  it("every render guard in admin-app uses the same permission", () => {
    const src = readFileSync("components/admin/admin-app.tsx", "utf8");
    const guards = Object.fromEntries([...src.matchAll(/section === "(\w+)" && user\.permissions\.includes\("([^"]+)"\)/g)].map((m) => [m[1], m[2]]));
    expect(guards).toEqual(Object.fromEntries(Object.entries(EXPECTED).filter(([, p]) => p !== null)));
  });

  it("one permission shows Overview plus exactly that tab", () => {
    for (const [p, s] of Object.entries(TAB_PERMISSION)) expect(shown([p as Permission])).toEqual(["overview", s]);
  });

  it("every role sees exactly the tabs its permissions allow", () => {
    for (const [role, perms] of Object.entries(ROLE_PERMISSIONS)) {
      const want = ["overview", ...Object.entries(TAB_PERMISSION).filter(([p]) => perms.includes(p as Permission)).map(([, s]) => s)];
      expect([...shown(perms)].sort(), role).toEqual(want.sort());
    }
  });
});
