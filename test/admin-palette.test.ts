// LM-ADM-14: palette filter, tour memory, EN/AR copy parity, source checks.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { adminNavGroups } from "@/lib/admin/copy";
import { filterSections, normalizeQuery, sectionLabel, tourMarkSeen, tourSeen } from "@/lib/admin/palette";
import { paletteCopy } from "@/lib/admin/palette-copy";
import { ROLE_PERMISSIONS } from "@/lib/api/staff-permissions";

const read = (p: string) => readFileSync(p, "utf8");
const allowed = (role: keyof typeof ROLE_PERMISSIONS) => adminNavGroups([...ROLE_PERMISSIONS[role]]).flatMap((g) => g.sections);

describe("palette filter", () => {
  it("matches English and Arabic labels, ignoring case and Arabic marks", () => {
    const all = allowed("super_admin");
    expect(filterSections(all, "ACTIV")).toEqual(["audit"]);
    expect(filterSections(all, sectionLabel("ar", "audit"))).toEqual(["audit"]);
    expect(filterSections(all, "سجل النَشاط")).toEqual(["audit"]);
    expect(filterSections(all, "")).toEqual(all);
    expect(filterSections(all, "zzzz")).toEqual([]);
    expect(normalizeQuery("  إدارة  ")).toBe("اداره") // ta marbuta folds to ha (R20, PR 71 low);
  });
  it("never lists a hidden section for a Lead Inbox Agent", () => {
    const agent = allowed("lead_inbox_agent");
    expect(agent).toEqual(["overview", "leads", "account"]);
    expect(filterSections(agent, "activity")).toEqual([]);
    expect(filterSections(agent, "staff")).toEqual([]);
    expect(filterSections(agent, "")).toEqual(["overview", "leads", "account"]);
  });
});

describe("tour memory", () => {
  it("remembers a staff member once, survives bad storage", () => {
    const raw = tourMarkSeen(null, "A@x.test");
    expect(raw).not.toContain("@"); // no e-mail kept in the browser
    expect(tourSeen(raw, "a@x.test")).toBe(true);
    expect(tourSeen(raw, "b@x.test")).toBe(false);
    expect(tourSeen("not json", "a@x.test")).toBe(false);
    expect(tourMarkSeen(raw, "a@x.test")).toBe(raw);
  });
});

describe("copy and source", () => {
  it("EN and AR have the same keys, 3 steps each, Arabic is Arabic", () => {
    expect(Object.keys(paletteCopy.ar).sort()).toEqual(Object.keys(paletteCopy.en).sort());
    expect(paletteCopy.en.steps).toHaveLength(3);
    expect(paletteCopy.ar.steps).toHaveLength(3);
    for (const v of [paletteCopy.ar.open, paletteCopy.ar.hint, paletteCopy.ar.count(0), paletteCopy.ar.steps[2].body]) expect(v).toMatch(/[\u0600-\u06ff]/);
  });
  it("shortcut, guards and ARIA are in the source", () => {
    const app = read("components/admin/admin-app.tsx");
    expect(app).toContain("items={adminNavGroups(user.permissions).flatMap("); // palette lists only permitted sections
    expect(app).toContain("event.ctrlKey || event.metaKey");
    expect(app).toContain('document.querySelector("[data-reason-confirm]")');
    expect(app).toContain("dialog !== null");
    expect(read("components/admin/admin-shell.tsx")).toContain("aria-keyshortcuts");
    expect(read("components/admin/admin-reason-confirm.tsx")).toContain("data-reason-confirm");
    const pal = read("components/admin/admin-palette.tsx");
    for (const s of ['role="combobox"', 'role="listbox"', 'role="option"', "aria-activedescendant", 'aria-live="polite"', "<AdminDialog open"]) expect(pal).toContain(s);
    expect(read("lib/admin/palette.ts")).toContain("usam-admin-tour-v1");
  });
});
