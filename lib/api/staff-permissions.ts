// Fixed permission list for the admin API (L-A1a), from ADMIN.md s.2-3.
// Day-one roles only (Q18): super_admin, admin, lead_inbox_agent.
// There is no permission editor: changing access means changing this file in a
// reviewed PR. The x-admin-token break-glass path keeps full access.

import type { STAFF_ROLES } from "@/db/schema";

export type StaffRole = (typeof STAFF_ROLES)[number];

export const PERMISSIONS = [
  "leads:view",
  "leads:assign",
  "leads:update-status",
  "privacy_requests:view",
  "privacy_requests:assign",
  "privacy_requests:answer",
  "privacy_requests:close",
  "consent:view",
  "outbox:view",
  "outbox:retry",
  "policies:view",
  "policies:edit-draft",
  "policies:publish",
  // L-A2: read the admin audit log (Super Admin and Admin).
  "audit:view",
  // LND-ADM-07: the Overview counts. Every role; each card still needs the
  // view permission of its own area (lib/api/admin-overview.ts).
  "overview:view",
  // O19-L15: the read-only System health tab (Super Admin and Admin).
  "health:view",
  // O19-L14a: read-only Staff list (Super Admin only; not added to the admin list).
  "staff:view",
  // O19-L14b: disable and restore a staff account (Super Admin only; step-up).
  "staff:manage",
  // O19-L09: export the filtered leads as CSV (Super Admin and Admin; step-up).
  "leads:export",
  // R14a: site switches (lib/flags.ts). Super Admin only (not in the admin list);
  // changing one needs step-up and a reason (ADMIN.md s.5: a flag off for everyone).
  "flags:view",
  "flags:manage",
  // R14c: editable page text (today the FAQ). Admin views and saves drafts;
  // publishing (or resetting to the built-in text) is Super Admin only, with step-up.
  "pages:view",
  "pages:edit-draft",
  "pages:publish",
  // Upgrade phase 4: plans and prices. Admin views and saves the draft; publishing, restoring and
  // exchange rates are Super Admin only, with step-up.
  "pricing:view",
  "pricing:edit-draft",
  "pricing:publish",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export const ROLE_PERMISSIONS: Record<StaffRole, readonly Permission[]> = {
  // Owner level: everything in the list.
  super_admin: PERMISSIONS,
  // ADMIN.md s.2: Lead Inbox, Privacy Requests, Consent view, Outbox, policies
  // except publishing ("publish Terms alone" is not allowed for Admin).
  admin: [
    "leads:view",
    "leads:assign",
    "leads:update-status",
    "privacy_requests:view",
    "privacy_requests:assign",
    "privacy_requests:answer",
    "privacy_requests:close",
    "consent:view",
    "outbox:view",
    "outbox:retry",
    "policies:view",
    "policies:edit-draft",
    "audit:view",
    "overview:view",
    "health:view",
    "leads:export",
    "pages:view",
    "pages:edit-draft",
    "pricing:view",
    "pricing:edit-draft",
  ],
  // ADMIN.md s.2: view, assign, change status of leads. Nothing else.
  lead_inbox_agent: ["leads:view", "leads:assign", "leads:update-status", "overview:view"],
};

/** L-A1b (ADMIN.md s.6): these roles must use MFA; until set up they may only enrol. */
export const MFA_REQUIRED_ROLES: readonly StaffRole[] = ["super_admin", "admin"];

export function mfaRequired(role: string): boolean {
  return (MFA_REQUIRED_ROLES as readonly string[]).includes(role);
}

/**
 * Sensitive actions (ADMIN.md s.5) need an MFA check in this session within
 * STEP_UP_MS, enforced in authorizeAdmin(). Policy publish, staff changes and
 * the leads export are here; add key/flag changes when their routes land.
 */
export const STEP_UP_PERMISSIONS: readonly Permission[] = ["policies:publish", "staff:manage", "leads:export", "flags:manage", "pages:publish", "pricing:publish"];
export const STEP_UP_MS = 5 * 60_000;

/**
 * Writes whose route records its OWN required audit entry (target, before and
 * after) BEFORE acting, via auditSensitive(): authorizeAdmin() then skips its
 * generic row and refuses at once when the log cannot be written. No step-up.
 */
export const AUDITED_WRITE_PERMISSIONS: readonly Permission[] = ["leads:update-status", "leads:assign", "privacy_requests:answer", "outbox:retry", "policies:edit-draft", "pages:edit-draft", "pricing:edit-draft"];

export function roleHas(role: string, permission: Permission): boolean {
  return (ROLE_PERMISSIONS as Record<string, readonly Permission[] | undefined>)[role]?.includes(permission) ?? false;
}

/**
 * The permission each existing admin route needs. Routes pass it to
 * authorizeAdmin(); test/staff-auth.test.ts checks every role against this map.
 */
export const ROUTE_PERMISSIONS = {
  "GET /api/v1/admin/leads": "leads:view",
  "PATCH /api/v1/admin/leads": "leads:update-status",
  "GET /api/v1/admin/leads/export": "leads:export",
  // ADM-06: who can take a lead (id and display name only), and assigning it.
  "GET /api/v1/admin/leads/assign": "leads:view",
  "GET /api/v1/admin/leads/notes": "leads:view",
  "POST /api/v1/admin/leads/notes": "leads:update-status",
  "PATCH /api/v1/admin/leads/assign": "leads:assign",
  "GET /api/v1/admin/privacy-requests": "privacy_requests:view",
  "PATCH /api/v1/admin/privacy-requests": "privacy_requests:answer",
  "GET /api/v1/admin/consent": "consent:view",
  "GET /api/v1/admin/outbox": "outbox:view",
  "POST /api/v1/admin/outbox/process": "outbox:retry",
  // R13b: put one event that gave up back in the queue (audited write).
  "POST /api/v1/admin/outbox/retry": "outbox:retry",
  "GET /api/v1/admin/policies": "policies:view",
  "POST /api/v1/admin/policies": "policies:publish",
  // R13c: policy text drafts (read the text to edit; save or discard a draft).
  "GET /api/v1/admin/policies/draft": "policies:view",
  "PUT /api/v1/admin/policies/draft": "policies:edit-draft",
  "DELETE /api/v1/admin/policies/draft": "policies:edit-draft",
  "GET /api/v1/admin/audit": "audit:view",
  "GET /api/v1/admin/overview": "overview:view",
  "GET /api/v1/admin/health": "health:view",
  // R14c: FAQ text (draft and publish).
  "GET /api/v1/admin/content/faq": "pages:view",
  "PUT /api/v1/admin/content/faq": "pages:edit-draft",
  "DELETE /api/v1/admin/content/faq": "pages:edit-draft",
  "POST /api/v1/admin/content/faq": "pages:publish",
  "GET /api/v1/admin/feedback": "pages:view",
  "GET /api/v1/admin/content/entry": "pages:view",
  "PUT /api/v1/admin/content/entry": "pages:edit-draft",
  "DELETE /api/v1/admin/content/entry": "pages:edit-draft",
  "POST /api/v1/admin/content/entry": "pages:publish",
  "GET /api/v1/usage": "overview:view",
  // Upgrade phase 4: the plans catalogue and the exchange rates.
  "GET /api/v1/admin/pricing": "pricing:view",
  "PUT /api/v1/admin/pricing": "pricing:edit-draft",
  "DELETE /api/v1/admin/pricing": "pricing:edit-draft",
  "POST /api/v1/admin/pricing": "pricing:publish",
  "GET /api/v1/admin/fx": "pricing:view",
  "POST /api/v1/admin/fx": "pricing:publish",
  // R14a: site switches.
  "GET /api/v1/admin/flags": "flags:view",
  "PATCH /api/v1/admin/flags": "flags:manage",
  "GET /api/v1/admin/staff": "staff:view",
  "PATCH /api/v1/admin/staff": "staff:manage",
  "POST /api/v1/admin/staff/invite": "staff:manage",
  "POST /api/v1/admin/staff/invite/reissue": "staff:manage",
  "POST /api/v1/admin/staff/reset": "staff:manage",
} as const satisfies Record<string, Permission>;
