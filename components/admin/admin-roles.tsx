"use client";

// Team > Roles (redesign P1): a plain-language, read-only explanation of what each role can do.
// The lists come from the same table the server enforces (lib/api/staff-permissions.ts).
import { ROLE_PERMISSIONS, mfaRequired, type StaffRole } from "@/lib/api/staff-permissions";
import type { AdminCopy, AdminLocale } from "@/lib/admin/copy";
import { shellCopy } from "@/lib/admin/shell-copy";

const ORDER: StaffRole[] = ["super_admin", "admin", "lead_inbox_agent"];

export function AdminRoles({ t, locale }: { t: AdminCopy; locale: AdminLocale }) {
  const sc = shellCopy[locale].roles;
  return (
    <section className="admin-roles" aria-label={shellCopy[locale].sections.roles.name}>
      <p>{sc.intro}</p>
      <ul className="admin-role-list" role="list">
        {ORDER.map((role) => (
          <li key={role} className="admin-role-card" data-role={role}>
            <h2>{t.roles[role]}</h2>
            {mfaRequired(role) && <p className="admin-hint">{sc.mfa}</p>}
            <h2>{sc.canLabel}</h2>
            {ROLE_PERMISSIONS[role].length === 0 ? <p>{sc.nothing}</p> : (
              <ul className="admin-perms" role="list">
                {ROLE_PERMISSIONS[role].map((perm) => <li key={perm}>{t.permissions[perm] ?? perm}</li>)}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
