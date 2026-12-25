// LM-ADM-10c admin layout: nav groups per role, environment bar, dark block,
// logical CSS. Screen behaviour is covered in the e2e specs.

import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AdminApp } from "@/components/admin/admin-app";
import { SECTION_PERMISSION, adminCopy, adminEnvName, adminNavGroups, type AdminSection } from "@/lib/admin/copy";
import { NAV_GROUPS, sectionFromPathname, sectionPath } from "@/lib/admin/nav";
import { shellCopy } from "@/lib/admin/shell-copy";
import { PERMISSIONS, ROLE_PERMISSIONS } from "@/lib/api/staff-permissions";
import type { Permission } from "@/lib/api/staff-permissions";

const css = readFileSync("app/admin/admin.css", "utf8");

describe("nav groups", () => {
  it("a role with every permission sees all sixteen sections in seven groups", () => {
    expect(adminNavGroups(PERMISSIONS)).toEqual([
      { id: "home", sections: ["overview"] },
      { id: "inbox", sections: ["leads", "privacy"] },
      { id: "website", sections: ["pages", "announcements", "products", "plans", "switches", "feedback"] },
      { id: "legal", sections: ["policies", "consent"] },
      { id: "team", sections: ["staff", "roles"] },
      { id: "system", sections: ["health", "outbox", "audit"] },
      { id: "me", sections: ["account"] },
    ]);
  });

  it("the lead inbox agent sees Overview, Leads and My account", () => {
    expect(adminNavGroups(ROLE_PERMISSIONS.lead_inbox_agent)).toEqual([
      { id: "home", sections: ["overview"] },
      { id: "inbox", sections: ["leads"] },
      { id: "me", sections: ["account"] },
    ]);
  });

  it("Overview and My account always show, and a group with no visible section is dropped", () => {
    expect(adminNavGroups([])).toEqual([{ id: "home", sections: ["overview"] }, { id: "me", sections: ["account"] }]);
    expect(adminNavGroups(["audit:view"])).toEqual([
      { id: "home", sections: ["overview"] },
      { id: "system", sections: ["audit"] },
      { id: "me", sections: ["account"] },
    ]);
  });

  it("every group and every section has a name in both languages, and a plain sentence", () => {
    for (const locale of ["en", "ar"] as const) {
      const sc = shellCopy[locale];
      for (const g of NAV_GROUPS) expect(sc.groups[g.id], g.id).toBeTruthy();
      for (const s of Object.keys(SECTION_PERMISSION) as AdminSection[]) {
        expect(sc.sections[s].name, s).toBeTruthy();
        expect(sc.sections[s].about.length, s).toBeGreaterThan(20);
      }
    }
    expect(shellCopy.ar.groups.home).toMatch(/[\u0600-\u06ff]/);
  });

  it("every section has its own address, and the address maps back", () => {
    const slugs = new Set<string>();
    for (const s of Object.keys(SECTION_PERMISSION) as AdminSection[]) {
      const path = sectionPath(s);
      expect(path.startsWith("/admin/")).toBe(true);
      expect(sectionFromPathname(path)).toBe(s);
      expect(sectionFromPathname(path + "/")).toBe(s);
      slugs.add(path);
    }
    expect(slugs.size).toBe(17);
    expect(sectionFromPathname("/admin")).toBe("overview");
    expect(sectionFromPathname("/admin/nope")).toBeNull();
    // P1.3: one lead has its own address; other sub-paths stay unknown.
    expect(sectionFromPathname("/admin/leads/123")).toBe("leads");
    expect(sectionFromPathname("/admin/staff/123")).toBeNull();
    expect(sectionFromPathname("/other")).toBeNull();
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

// The section map written out on purpose (PR 68 low 4): a change in lib/admin/nav.ts
// alone, or in one render guard in components/admin/admin-app.tsx alone, fails here.
const EXPECTED = {
  overview: null, leads: "leads:view", privacy: "privacy_requests:view",
  pages: "pages:view", announcements: "pages:view", products: "health:view", plans: "pricing:view", switches: "flags:view", feedback: "pages:view",
  policies: "policies:view", consent: "consent:view",
  staff: "staff:view", roles: "staff:view",
  health: "health:view", outbox: "outbox:view", audit: "audit:view",
  account: null,
} as const;
const shown = (p: readonly Permission[]) => adminNavGroups(p).flatMap((g) => g.sections);

describe("each section keeps its own permission", () => {
  it("the exported map is exactly this table", () => {
    expect(SECTION_PERMISSION).toEqual(EXPECTED);
  });

  it("every render guard in admin-app uses the same permission", () => {
    const src = readFileSync("components/admin/admin-app.tsx", "utf8");
    const guards = Object.fromEntries([...src.matchAll(/activeSection === "(\w+)" && user\.permissions\.includes\("([^"]+)"\)/g)].map((m) => [m[1], m[2]]));
    expect(guards).toEqual(Object.fromEntries(Object.entries(EXPECTED).filter(([, p]) => p !== null)));
  });

  it("one permission shows exactly the sections that need it, plus Overview and My account", () => {
    const perms = new Set<string>(Object.values(EXPECTED).filter((p) => p !== null) as string[]);
    for (const perm of perms) {
      const want = Object.entries(EXPECTED).filter(([, p]) => p === null || p === perm).map(([s]) => s);
      expect([...shown([perm as Permission])].sort(), perm).toEqual(want.sort());
    }
  });

  it("every role sees exactly the sections its permissions allow", () => {
    for (const [role, perms] of Object.entries(ROLE_PERMISSIONS)) {
      const want = Object.entries(EXPECTED).filter(([, p]) => p === null || perms.includes(p as Permission)).map(([s]) => s);
      expect([...shown(perms)].sort(), role).toEqual(want.sort());
    }
  });

  it("the permission list is no longer shown on any screen", () => {
    const src = readFileSync("components/admin/admin-app.tsx", "utf8");
    expect(src).not.toContain("t.home.canDo");
  });
});
