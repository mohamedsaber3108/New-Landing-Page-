// Admin screens copy (L-A1c / L-A3a), English and Arabic in one typed shape.
// test/admin-copy.test.ts checks both languages have the same keys and that
// every permission in lib/api/staff-permissions.ts has a label.

import type { Permission, StaffRole } from "@/lib/api/staff-permissions";

export type AdminLocale = "en" | "ar";

export type AdminCopy = {
  title: string;
  language: string;
  signIn: { heading: string; email: string; passphrase: string; submit: string; busy: string; bad: string; missing: string; ended: string };
  mfa: { heading: string; intro: string; code: string; hint: string; submit: string; bad: string; restart: string };
  enrol: {
    heading: string; intro: string; start: string; uriLabel: string; secretLabel: string; noQr: string;
    code: string; hint: string; confirm: string; bad: string;
    codesHeading: string; codesIntro: string; saved: string; continue: string;
  };
  home: {
    heading: string; signedInAs: string; role: string; canDo: string; signOut: string;
    newCodes: string; newCodesDone: string; next: string;
  };
  overview: {
    heading: string; asOf: string; loading: string; unavailable: string; failed: string; retry: string; refresh: string; updated: string; none: string; noAudit: string;
    cards: Record<"new_leads" | "open_privacy_requests" | "failed_outbox" | "last_audit" | "helpful_yes" | "helpful_no", { title: string; definition: string }>;
  };
  leads: {
    tab: string; heading: string; status: string; kind: string; all: string; apply: string; loading: string; failed: string;
    empty: string; more: string; showMessage: string; hideMessage: string; received: string; age: (days: number, hours: number) => string;
    reference: string; from: string; email: string; organization: string; message: string; count: (n: number) => string;
    changeStatus: string; save: string; saving: string; saved: (reference: string, status: string) => string; conflict: string; saveFailed: string; noChange: string;
    assignee: string; unassigned: string; assign: string; assigned: (reference: string, who: string) => string; assignConflict: string; assignFailed: string;
    exportCsv: string; exporting: string; exportDone: string; exportTruncated: string; exportFailed: string; exportLimited: string; exportLimitedIn: (minutes: number) => string;
    statuses: Record<"received" | "triaged" | "assigned" | "in_progress" | "resolved" | "closed", string>;
    kinds: Record<"general" | "product-help" | "partnership" | "government" | "enterprise" | "waitlist", string>;
  };
  audit: {
    tab: string; heading: string; intro: string; result: string; from: string; to: string; all: string; apply: string;
    loading: string; failed: string; empty: string; more: string; count: (n: number) => string;
    when: string; who: string; action: string; target: string; change: string; badDates: string;
    results: Record<"success" | "denied" | "failed", string>;
    actors: Record<"staff" | "break_glass" | "anonymous" | "server_cli", string>;
    actions: Record<string, string>;
  };
  privacy: {
    tab: string; heading: string; intro: string; status: string; all: string; apply: string; loading: string; failed: string;
    empty: string; more: string; count: (n: number) => string; received: string; reference: string; type: string; from: string; email: string;
    related: string; language: string; message: string; showMessage: string; hideMessage: string;
    verified: string; notVerified: string; readOnly: string;
    work: string; keepStatus: string; nextStatus: string; identityChecked: string; assignedTo: string; note: string;
    save: string; saving: string; saved: (reference: string) => string; conflict: string; saveFailed: string; gate: string; noChange: string;
    statuses: Record<"received" | "identity_verification" | "in_review" | "action_in_progress" | "completed" | "rejected", string>;
    types: Record<"access" | "correction" | "deletion" | "withdraw-consent" | "question", string>;
    languages: Record<"en" | "ar", string>;
  };
  outbox: {
    tab: string; heading: string; intro: string; status: string; all: string; apply: string; loading: string; failed: string;
    empty: string; more: string; count: (n: number) => string; created: string; reference: string; attempts: string; nextTry: string;
    delivered: string; lastError: string; readOnly: string; noChannel: string; noChannelHttp: string;
    resend: string; retrying: string; retried: string; retryConflict: string; retryFailed: string; retryHint: string;
    statuses: Record<"pending" | "delivering" | "delivered" | "failed" | "dead_letter", string>;
    types: Record<string, string>;
  };
  consent: {
    tab: string; heading: string; intro: string; loading: string; failed: string; empty: string;
    byType: string; byVersion: string; event: string; result: string; policy: string; version: string; count: string; noVersion: string;
    events: Record<"terms_acceptance" | "privacy_acknowledgement" | "privacy_notice_presented" | "marketing_consent" | "cookie_choice", string>;
    statuses: Record<"granted" | "denied" | "withdrawn", string>;
    policies: Record<string, string>;
  };
  policies: {
    tab: string; heading: string; intro: string; loading: string; failed: string; empty: string;
    count: (n: number) => string; baseline: string; published: string; notPublished: string; effective: string; versions: string; readOnly: string;
    types: Record<"privacy" | "terms" | "cookies" | "refunds" | "payments" | "ai-use" | "privacy-requests", string>;
    approvals: Record<"draft" | "in_review" | "published" | "retired", string>;
    publish: {
      history: string; preview: string; publish: string; cancel: string; loading: string;
      historyHeading: string; historyEmpty: string; historyFailed: string; saved: string;
      previewHeading: string; previewNone: string; previewFailed: string; previewVersion: string;
      previewBuiltIn: (builtIn: string) => string; confirmReplaces: (live: string) => string;
      confirm: (policy: string, language: string, version: string) => string;
      confirmHint: string; confirmButton: string; saving: string;
      done: (policy: string, language: string, version: string) => string;
      refused: string; failed: string;
      statuses: Record<string, string>;
    };
    editor: {
      edit: string; heading: string; loading: string; failed: string; fromDraft: string; fromCurrent: string;
      title: string; scope: string; appliesTo: string; sectionHeading: (n: number) => string; sectionBody: (n: number) => string; bodyHint: string;
      reason: string; save: string; saving: string; saved: string; discard: string; discarded: string; refused: string; saveFailed: string;
      publishDraft: string; version: string; versionHint: string; confirm: (policy: string, language: string, version: string) => string;
      confirmHint: string; published: (policy: string, language: string, version: string) => string; publishRefused: string; publishFailed: string;
    };
    languages: Record<"en" | "ar", string>;
  };
  health: {
    tab: string; heading: string; intro: string; loading: string; failed: string; readOnly: string;
    statusTitle: string; overall: string; monitoring: string; on: string; off: string; incidents: string; database: string; dbOk: string; dbDown: string;
    components: string; checked: string; never: string; outbox: string; unreadable: string; channel: string; asOf: string;
    states: Record<string, string>;
    channels: Record<"webhook" | "invalid_webhook" | "none", string>;
  };
  staff: {
    tab: string; heading: string; intro: string; loading: string; failed: string; empty: string;
    count: (n: number) => string; email: string; role: string; mfa: string; mfaOn: string; mfaOff: string;
    state: string; active: string; disabled: string; pending: string; lockedUntil: string; notLocked: string;
    created: string; lastSignIn: string; never: string; readOnly: string;
    disable: string; restore: string; reasonLabel: string; reasonHint: string;
    confirmDisable: (name: string) => string; confirmRestore: (name: string) => string;
    confirm: string; cancel: string; saving: string; reasonRequired: string;
    doneDisabled: (name: string) => string; doneRestored: (name: string) => string;
    refused: string; saveFailed: string;
    changeRole: string; roleLabel: string; sameRole: string; refusedRole: string;
    confirmRole: (name: string, from: string, to: string) => string; doneRole: (name: string, role: string) => string;
  };
  tabs: { label: string; overview: string; groups: Record<"work" | "people" | "system", string> };
  env: { product: string; label: string; names: Record<"production" | "development" | "test", string> };
  states: { loading: string; empty: string; error: string; forbidden: string; stale: string; retry: string; lastUpdated: string; filtersPending: string };
  stepUp: { heading: string; intro: string; code: string; submit: string; cancel: string; bad: string };
  timeout: { heading: string; body: (minutes: number) => string; stay: string; signOut: string };
  errors: { network: string; tooMany: string; unavailable: string; generic: string; signOutFailed: string };
  loading: string;
  noScript: string;
  roles: Record<StaffRole, string>;
  permissions: Record<Permission, string>;
};

const en: AdminCopy = {
  title: "USAM staff sign-in",
  language: "العربية",
  signIn: {
    heading: "Staff sign-in",
    email: "Email",
    passphrase: "Passphrase",
    submit: "Sign in",
    busy: "Signing in…",
    bad: "Email or passphrase is not correct.",
    missing: "Enter your email and passphrase.",
    ended: "Your session has ended. Please sign in again.",
  },
  mfa: {
    heading: "Enter your code",
    intro: "Open your authenticator app and enter the 6-digit code. You can also use one of your backup codes.",
    code: "Code or backup code",
    hint: "6 digits, or a backup code like ABCDE-FGHIJ. You can paste it.",
    submit: "Continue",
    bad: "The code is not correct.",
    restart: "Start again",
  },
  enrol: {
    heading: "Set up two-step sign-in",
    intro: "Your role must use an authenticator app. Add this account to the app, then enter the code it shows.",
    start: "Start set-up",
    uriLabel: "Set-up link (for apps that accept a link)",
    secretLabel: "Set-up key (type it into the app)",
    noQr: "A QR code is not shown: this page makes no outside requests and has no local QR maker yet. Use the set-up key or the link.",
    code: "6-digit code from the app",
    hint: "You can paste it.",
    confirm: "Confirm",
    bad: "The code is not correct.",
    codesHeading: "Your backup codes",
    codesIntro: "Each code works once if you lose your phone. They are shown only now. Save them somewhere safe.",
    saved: "I saved my backup codes",
    continue: "Continue",
  },
  home: {
    heading: "Staff area",
    signedInAs: "Signed in as",
    role: "Role",
    canDo: "What this role can do",
    signOut: "Sign out",
    newCodes: "Make new backup codes",
    newCodesDone: "New backup codes are ready. The old ones no longer work.",
    next: "The Lead Inbox comes next.",
  },
  overview: {
    heading: "Overview",
    asOf: "Updated",
    loading: "Loading the numbers…",
    unavailable: "Could not read this number.",
    failed: "The overview could not be loaded.",
    retry: "Try again",
    refresh: "Refresh",
    updated: "The numbers are updated.",
    none: "Your role has no overview numbers.",
    noAudit: "No entries yet",
    cards: {
      new_leads: { title: "New leads", definition: "Enquiries with status received, not yet triaged." },
      open_privacy_requests: { title: "Open privacy requests", definition: "Requests not completed or rejected." },
      failed_outbox: { title: "Failed notifications", definition: "Outbox events failed or moved to dead letter." },
      last_audit: { title: "Last audit entry", definition: "Time of the newest audit log row (UTC)." },
      helpful_yes: { title: "Helpful: yes", definition: "Pages marked helpful by readers (Docs and FAQ), all time." },
      helpful_no: { title: "Helpful: no", definition: "Pages marked not helpful by readers (Docs and FAQ), all time." },
    },
  },
  leads: {
    tab: "Leads",
    heading: "Leads",
    status: "Status",
    kind: "Type",
    all: "All",
    apply: "Show",
    loading: "Loading leads…",
    failed: "The leads could not be loaded.",
    empty: "No leads match these filters.",
    more: "Show older leads",
    showMessage: "Show message",
    hideMessage: "Hide message",
    received: "Received",
    age: (d, h) => (d > 0 ? `${d} d ${h} h ago` : `${h} h ago`),
    reference: "Reference",
    from: "From",
    email: "Email",
    organization: "Organization",
    message: "Message",
    count: (n) => (n === 1 ? "1 lead shown" : `${n} leads shown`),
    changeStatus: "Change status",
    save: "Save status",
    saving: "Saving…",
    saved: (ref, st) => `${ref}: status is now ${st}.`,
    conflict: "Someone changed this lead meanwhile. Show the list again, then retry.",
    noChange: "This is already the status. Nothing to save.",
    saveFailed: "The status could not be saved.",
    assignee: "Assigned to",
    unassigned: "Nobody",
    assign: "Assign",
    assigned: (ref, who) => `${ref}: assigned to ${who}.`,
    assignConflict: "Someone changed the assignee meanwhile. Show the list again, then retry.",
    assignFailed: "The assignee could not be saved.",
    exportCsv: "Export CSV",
    exporting: "Preparing the file…",
    exportDone: "The file was downloaded. It holds the newest leads for the filters shown, up to 5,000. Cells that start with = + - or @ get a leading apostrophe so a spreadsheet does not run them.",
    exportTruncated: "The file was downloaded, but it stops at the newest 5,000 leads. Narrow the filters to get the rest.",
    exportFailed: "The file could not be created.",
    exportLimited: "Too many exports for now. You can export up to 10 times an hour. Please wait a little and try again.",
    exportLimitedIn: (m) => `Too many exports for now. You can export up to 10 times an hour. Try again in ${m} minute${m === 1 ? "" : "s"}.`,
    statuses: { received: "Received", triaged: "Triaged", assigned: "Assigned", in_progress: "In progress", resolved: "Resolved", closed: "Closed" },
    kinds: { general: "General", "product-help": "Product help", partnership: "Partnership", government: "Government", enterprise: "Enterprise", waitlist: "Waitlist" },
  },
  audit: {
    tab: "Audit log",
    heading: "Audit log",
    intro: "Every staff action, sign-in and refused try, newest first. Rows cannot be edited.",
    result: "Result",
    from: "From (UTC date)",
    to: "To (UTC date)",
    all: "All",
    apply: "Show",
    loading: "Loading the audit log…",
    failed: "The audit log could not be loaded.",
    empty: "No entries match these filters.",
    more: "Show older entries",
    count: (n) => (n === 1 ? "1 entry shown" : `${n} entries shown`),
    when: "When",
    who: "Who",
    action: "Action",
    target: "Target",
    change: "Change",
    badDates: "The start date must be on or before the end date.",
    results: { success: "Done", denied: "Refused", failed: "Failed" },
    actors: { staff: "Staff", break_glass: "Emergency token", anonymous: "Not signed in", server_cli: "Server tool" },
    actions: {
      "auth:login": "Sign-in", "auth:login-mfa": "Sign-in code", "auth:logout": "Sign-out",
      "auth:mfa-setup": "Two-step set-up started", "auth:mfa-verify": "Two-step set-up confirmed",
      "auth:mfa-step-up": "Code check for a sensitive action", "auth:mfa-backup-codes": "New backup codes", "auth:setup": "Set up an account from an invite link",
      "staff:create": "Staff account created",
      "staff:mfa-reset": "Two-step sign-in reset (server tool)",
      "staff:mfa-key-rotate": "Two-step sign-in key changed (server tool)",
      "staff:passphrase-reset": "Passphrase reset (server tool)",
      "staff:manage": "Staff account disabled or restored",
      "leads:export": "Leads exported to a CSV file",
      "flags:view": "Site switches viewed",
      "flags:manage": "Site switch changed",
      "pages:view": "Page text viewed",
      "pages:edit-draft": "Page text draft saved or discarded",
      "pages:publish": "Page text published or reset",
    },
  },
  privacy: {
    tab: "Privacy requests",
    heading: "Privacy requests",
    intro: "Requests from the Privacy Requests page, newest first. Check the person's identity before any data is shared, changed or deleted. This screen only reads.",
    status: "Status",
    all: "All",
    apply: "Show",
    loading: "Loading privacy requests…",
    failed: "The privacy requests could not be loaded.",
    empty: "No privacy requests match this filter.",
    more: "Show older requests",
    count: (n) => (n === 1 ? "1 request shown" : `${n} requests shown`),
    received: "Received",
    reference: "Reference",
    type: "Request",
    from: "From",
    email: "Email",
    related: "Their reference",
    language: "Language",
    message: "Message",
    showMessage: "Show message",
    hideMessage: "Hide message",
    verified: "Identity checked",
    notVerified: "Identity not checked yet",
    readOnly: "Your role can read requests but not change them.",
    work: "Work on this request",
    keepStatus: "Keep the current status",
    nextStatus: "Move to",
    identityChecked: "Identity checked",
    assignedTo: "Set who handles it (replaces the saved name; not shown in this list)",
    note: "New staff note, replaces the saved one (not sent to the person, not shown in this list)",
    save: "Save",
    saving: "Saving…",
    saved: (ref) => `${ref}: saved.`,
    conflict: "This change is not allowed now, or someone changed the request meanwhile. Show the list again, then retry.",
    saveFailed: "The change could not be saved.",
    gate: "Access, correction and deletion requests need the identity check before they can be actioned or completed.",
    noChange: "Nothing to save.",
    statuses: { received: "Received", identity_verification: "Checking identity", in_review: "In review", action_in_progress: "Action in progress", completed: "Completed", rejected: "Rejected" },
    types: { access: "See my data", correction: "Correct my data", deletion: "Delete my data", "withdraw-consent": "Withdraw consent", question: "Question" },
    languages: { en: "English", ar: "Arabic" },
  },
  outbox: {
    tab: "Notifications",
    heading: "Notification outbox",
    intro: "Every message the site queued for the team (new lead, new privacy request), newest first. Failed ones show the reason in safe words. The lead or request itself is never lost when a message fails.",
    status: "Status",
    all: "All",
    apply: "Show",
    loading: "Loading notifications…",
    failed: "The notifications could not be loaded.",
    empty: "No notifications match this filter.",
    more: "Show older notifications",
    count: (n) => (n === 1 ? "1 notification shown" : `${n} notifications shown`),
    created: "Queued",
    reference: "About",
    attempts: "Tries",
    nextTry: "Next try",
    delivered: "Delivered",
    lastError: "Last problem",
    readOnly: "Your role can read this list but not retry events.",
    resend: "Try sending again",
    retrying: "Putting it back in the queue…",
    retried: "Back in the queue. It is sent on the next run.",
    retryConflict: "This event is not waiting for a retry any more. Show the list again.",
    retryFailed: "The event could not be put back in the queue.",
    retryHint: "Try sending again puts an event that gave up back in the queue. Nothing is sent until the next run.",
    noChannel: "No delivery channel is set on the server, so messages stay Waiting and nothing is sent. The leads and requests are stored either way.",
    noChannelHttp: "A webhook is set on the server, but it is not a valid https address, so it is ignored. It must start with https. Until then messages stay Waiting and nothing is sent. The leads and requests are stored either way.",
    statuses: { pending: "Waiting", delivering: "Sending", delivered: "Delivered", failed: "Failed, will retry", dead_letter: "Gave up" },
    types: { "lead.created": "New lead", "privacy_request.created": "New privacy request" },
  },
  consent: {
    tab: "Consent records",
    heading: "Consent records",
    intro: "Counts of recorded consent events. Each event keeps its policy version and time; no names are shown here.",
    loading: "Loading consent records…",
    failed: "The consent records could not be loaded.",
    empty: "No consent events are recorded yet.",
    byType: "By event and answer",
    byVersion: "By policy version",
    event: "Event",
    result: "Answer",
    policy: "Policy",
    version: "Version",
    count: "Events",
    noVersion: "No version",
    events: { terms_acceptance: "Terms accepted", privacy_acknowledgement: "Privacy notice acknowledged", privacy_notice_presented: "Privacy notice shown", marketing_consent: "Product news by email", cookie_choice: "Cookie choice" },
    statuses: { granted: "Yes", denied: "No", withdrawn: "Withdrawn" },
    policies: { privacy: "Privacy Policy", terms: "Terms of Use", cookies: "Cookie Policy" },
  },
  policies: {
    tab: "Policies",
    heading: "Site policies",
    intro: "Each policy in English and Arabic: the built-in text and the release that is published now. Staff who may publish can see the history, preview the text and publish the built-in version.",
    loading: "Loading policies…",
    failed: "The policies could not be loaded.",
    empty: "No policies were returned.",
    count: (n) => (n === 1 ? "1 policy shown" : `${n} policies shown`),
    baseline: "Built-in version",
    published: "Published version",
    notPublished: "Not published",
    effective: "Effective from",
    versions: "Versions kept",
    readOnly: "Your role can read policies but not edit or publish them.",
    types: { privacy: "Privacy Policy", terms: "Terms of Use", cookies: "Cookie Policy", refunds: "Refund Policy", payments: "Payment Policy", "ai-use": "AI Use Policy", "privacy-requests": "Privacy Requests" },
    approvals: { draft: "Draft", in_review: "In review", published: "Published", retired: "Retired" },
    publish: {
      history: "History",
      preview: "Preview",
      publish: "Publish",
      cancel: "Cancel",
      loading: "Loading…",
      historyHeading: "Versions kept in this language",
      historyEmpty: "Nothing was published in this language yet.",
      historyFailed: "The history could not be loaded.",
      saved: "Saved",
      previewHeading: "Text to preview",
      previewNone: "No text was returned.",
      previewFailed: "The preview could not be loaded.",
      previewVersion: "Version shown",
      previewBuiltIn: (builtIn) => `This is the built-in text, version ${builtIn}: the exact text that Publish makes live.`,
      confirmReplaces: (live) => `Live now: version ${live}. Publishing replaces it with the built-in text shown in Preview.`,
      confirm: (policy, language, version) => `Publish ${policy} (${language}) version ${version}?`,
      confirmHint: "This makes the built-in text the published text in this language. It is saved in the audit log. The release that is live now stays in the history. Publish only text the owner or legal adviser has approved.",
      confirmButton: "Publish",
      saving: "Publishing…",
      done: (policy, language, version) => `${policy} (${language}) version ${version} is published.`,
      refused: "Not done. The server did not accept this version.",
      failed: "The policy could not be published.",
      statuses: { current: "Live", retired: "Retired" },
    },
    editor: {
      edit: "Edit text",
      heading: "Edit the text (draft)",
      loading: "Loading the text…",
      failed: "The text could not be loaded.",
      fromDraft: "This is the saved draft. It is not live.",
      fromCurrent: "This is the text in force now. Saving makes a draft; nothing goes live until a Super Admin publishes it.",
      title: "Title",
      scope: "Scope",
      appliesTo: "Applies to",
      sectionHeading: (n) => `Section ${n} heading`,
      sectionBody: (n) => `Section ${n} text`,
      bodyHint: "One paragraph per block; leave an empty line between paragraphs.",
      reason: "Reason for this change (5 to 200 characters, kept in the audit log)",
      save: "Save draft",
      saving: "Saving…",
      saved: "Draft saved. It is not live.",
      discard: "Discard draft",
      discarded: "Draft discarded.",
      refused: "The draft was refused: every field needs text, within the limits, and a reason.",
      saveFailed: "The draft could not be saved.",
      publishDraft: "Publish draft",
      version: "New version name",
      versionHint: "For example 2026-12-15-r1. It must differ from the live version.",
      confirm: (policy, language, version) => `Publish the draft text of ${policy} (${language}) as version ${version}?`,
      confirmHint: "Publish only text that counsel has approved. The draft becomes the live text and is then removed.",
      published: (policy, language, version) => `${policy} (${language}) version ${version} is live.`,
      publishRefused: "Publishing was refused: check the version name, or save the draft again.",
      publishFailed: "The draft could not be published.",
    },
    languages: { en: "English", ar: "Arabic" },
  },
  health: {
    tab: "System health",
    heading: "System health",
    intro: "What the server knows right now. Nothing here is guessed: a number that cannot be read says so.",
    loading: "Loading system health…",
    failed: "The system health could not be loaded.",
    readOnly: "This screen only reads. It is not live monitoring.",
    statusTitle: "Public status",
    overall: "Overall state",
    monitoring: "Live monitoring",
    on: "On",
    off: "Off",
    incidents: "Incidents listed",
    database: "Database",
    dbOk: "Answers",
    dbDown: "Did not answer",
    components: "Products",
    checked: "Last checked",
    never: "Never checked",
    outbox: "Notification outbox",
    unreadable: "Could not read",
    channel: "Delivery channel",
    asOf: "Read at (UTC)",
    states: { operational: "Operational", trouble: "Having trouble" },
    channels: { webhook: "Set (https webhook)", invalid_webhook: "Webhook set but not https, ignored", none: "Not set" },
  },
  staff: {
    tab: "Staff",
    heading: "Staff accounts",
    intro: "Everyone who can sign in to the staff area. Only the Super Admin sees this. Passwords and MFA secrets are never shown.",
    loading: "Loading staff…",
    failed: "The staff list could not be loaded.",
    empty: "No staff accounts were returned.",
    count: (n) => (n === 1 ? "1 account shown" : `${n} accounts shown`),
    email: "Email",
    role: "Role",
    mfa: "Two-step sign-in",
    mfaOn: "On",
    mfaOff: "Off",
    state: "Account",
    active: "Active",
    disabled: "Disabled",
    pending: "Invited, not set up yet",
    lockedUntil: "Locked until",
    notLocked: "Not locked",
    created: "Created",
    lastSignIn: "Last sign-in",
    never: "No sign-in recorded",
    readOnly: "Inviting new staff comes in a later step.",
    disable: "Disable account",
    restore: "Restore account",
    reasonLabel: "Reason (required)",
    reasonHint: "Saved in the audit log. Do not write personal details.",
    confirmDisable: (name) => `Disable ${name}? They are signed out now and cannot sign in until restored.`,
    confirmRestore: (name) => `Restore ${name}? They can sign in again.`,
    confirm: "Confirm",
    cancel: "Cancel",
    saving: "Saving…",
    reasonRequired: "Write a reason first.",
    doneDisabled: (name) => `${name} is disabled.`,
    doneRestored: (name) => `${name} is active again.`,
    refused: "Not done. You cannot disable your own account or the last active Super Admin.",
    saveFailed: "The change could not be saved.",
    changeRole: "Change role",
    roleLabel: "New role",
    sameRole: "Choose a different role.",
    refusedRole: "Not done. You cannot change your own role or demote the last active Super Admin.",
    confirmRole: (name, from, to) => `Change ${name} from ${from} to ${to}? They are signed out now and get the new access when they sign in again.`,
    doneRole: (name, role) => `${name} is now ${role}.`,
  },
  tabs: { label: "Staff sections", overview: "Overview", groups: { work: "Work", people: "People and privacy", system: "System" } },
  env: { product: "USAM portal admin", label: "Environment", names: { production: "Production build", development: "Development build", test: "Test build" } },
  states: {
    loading: "Loading…",
    empty: "Nothing to show yet.",
    error: "This could not be loaded.",
    forbidden: "Your role does not have permission to see this.",
    stale: "This information may be out of date. The last refresh did not work.",
    retry: "Try again",
    lastUpdated: "Last updated",
    filtersPending: "You changed a filter. Press Show to apply it. The list below is the old one.",
  },
  stepUp: {
    heading: "Confirm it is you",
    intro: "This action needs a fresh code from your authenticator app or a backup code.",
    code: "Code or backup code",
    submit: "Confirm",
    cancel: "Cancel",
    bad: "The code is not correct.",
  },
  timeout: {
    heading: "Still there?",
    body: (m) => `You will be signed out in about ${m} minute${m === 1 ? "" : "s"} because nothing happened.`,
    stay: "Stay signed in",
    signOut: "Sign out now",
  },
  errors: {
    network: "Could not reach the server. Check your connection and try again.",
    tooMany: "Too many tries. Please wait a few minutes and try again.",
    unavailable: "This is not available right now. Please try again later.",
    generic: "Something went wrong. Please try again.",
    signOutFailed: "Sign-out did not go through. Try again, or close the browser.",
  },
  loading: "Loading the staff area…",
  noScript: "The staff area needs JavaScript. Please turn it on and reload this page.",
  roles: { super_admin: "Super Admin", admin: "Admin", lead_inbox_agent: "Lead Inbox Agent" },
  permissions: {
    "leads:view": "See leads",
    "leads:assign": "Assign leads",
    "leads:update-status": "Change a lead's status",
    "privacy_requests:view": "See privacy requests",
    "privacy_requests:assign": "Assign privacy requests",
    "privacy_requests:answer": "Answer privacy requests",
    "privacy_requests:close": "Close privacy requests",
    "consent:view": "See consent records",
    "outbox:view": "See the message outbox",
    "outbox:retry": "Retry outbox messages",
    "policies:view": "See policies",
    "policies:edit-draft": "Edit policy drafts",
    "policies:publish": "Publish policies",
    "audit:view": "Read the audit log",
    "overview:view": "See the overview numbers",
    "health:view": "See system health",
    "staff:view": "See staff accounts",
    "staff:manage": "Disable, restore and change the role of staff accounts",
    "leads:export": "Export leads as a CSV file",
    "flags:view": "See the site switches",
    "flags:manage": "Change a site switch",
    "pages:view": "See page text drafts",
    "pages:edit-draft": "Edit page text as a draft",
    "pages:publish": "Publish page text",
  },
};

const ar: AdminCopy = {
  title: "دخول فريق يوزام",
  language: "English",
  signIn: {
    heading: "دخول الفريق",
    email: "البريد الإلكتروني",
    passphrase: "عبارة المرور",
    submit: "دخول",
    busy: "جارٍ الدخول…",
    bad: "البريد الإلكتروني أو عبارة المرور غير صحيحة.",
    missing: "اكتب بريدك الإلكتروني وعبارة المرور.",
    ended: "انتهت جلستك. سجّل الدخول مرة أخرى.",
  },
  mfa: {
    heading: "اكتب الرمز",
    intro: "افتح تطبيق المصادقة واكتب الرمز المكوّن من 6 أرقام. يمكنك أيضًا استخدام أحد الرموز الاحتياطية.",
    code: "الرمز أو الرمز الاحتياطي",
    hint: "6 أرقام، أو رمز احتياطي مثل ABCDE-FGHIJ. يمكنك لصقه.",
    submit: "متابعة",
    bad: "الرمز غير صحيح.",
    restart: "ابدأ من جديد",
  },
  enrol: {
    heading: "إعداد الدخول بخطوتين",
    intro: "دورك يتطلب تطبيق مصادقة. أضف هذا الحساب إلى التطبيق، ثم اكتب الرمز الذي يظهر فيه.",
    start: "ابدأ الإعداد",
    uriLabel: "رابط الإعداد (للتطبيقات التي تقبل رابطًا)",
    secretLabel: "مفتاح الإعداد (اكتبه في التطبيق)",
    noQr: "لا يظهر رمز QR: هذه الصفحة لا ترسل أي طلب خارجي ولا يوجد بعد صانع QR محلي. استخدم مفتاح الإعداد أو الرابط.",
    code: "الرمز من التطبيق (6 أرقام)",
    hint: "يمكنك لصقه.",
    confirm: "تأكيد",
    bad: "الرمز غير صحيح.",
    codesHeading: "رموزك الاحتياطية",
    codesIntro: "كل رمز يعمل مرة واحدة إذا فقدت هاتفك. تظهر الآن فقط. احفظها في مكان آمن.",
    saved: "حفظت رموزي الاحتياطية",
    continue: "متابعة",
  },
  home: {
    heading: "منطقة الفريق",
    signedInAs: "دخلت باسم",
    role: "الدور",
    canDo: "ما يستطيع هذا الدور فعله",
    signOut: "خروج",
    newCodes: "إنشاء رموز احتياطية جديدة",
    newCodesDone: "الرموز الاحتياطية الجديدة جاهزة. الرموز القديمة لم تعد تعمل.",
    next: "صندوق العملاء المحتملين يأتي لاحقًا.",
  },
  overview: {
    heading: "نظرة عامة",
    asOf: "آخر تحديث",
    loading: "جارٍ تحميل الأرقام…",
    unavailable: "تعذّرت قراءة هذا الرقم.",
    failed: "تعذّر تحميل النظرة العامة.",
    retry: "حاول مرة أخرى",
    refresh: "تحديث",
    updated: "تم تحديث الأرقام.",
    none: "لا توجد أرقام لدورك في النظرة العامة.",
    noAudit: "لا توجد سجلات بعد",
    cards: {
      new_leads: { title: "عملاء محتملون جدد", definition: "استفسارات بحالة «مستلم» لم تُفرز بعد." },
      open_privacy_requests: { title: "طلبات خصوصية مفتوحة", definition: "طلبات لم تكتمل ولم تُرفض." },
      failed_outbox: { title: "إشعارات فاشلة", definition: "أحداث صندوق الإرسال الفاشلة أو المنقولة إلى قائمة الإخفاق." },
      last_audit: { title: "آخر سجل تدقيق", definition: "وقت أحدث صف في سجل التدقيق (بتوقيت UTC)." },
      helpful_yes: { title: "مفيد: نعم", definition: "الصفحات التي قال القرّاء إنها مفيدة (الوثائق والأسئلة الشائعة)، منذ البداية." },
      helpful_no: { title: "مفيد: لا", definition: "الصفحات التي قال القرّاء إنها غير مفيدة (الوثائق والأسئلة الشائعة)، منذ البداية." },
    },
  },
  leads: {
    tab: "العملاء المحتملون",
    heading: "العملاء المحتملون",
    status: "الحالة",
    kind: "النوع",
    all: "الكل",
    apply: "عرض",
    loading: "جارٍ تحميل العملاء المحتملين…",
    failed: "تعذّر تحميل العملاء المحتملين.",
    empty: "لا يوجد عملاء محتملون بهذه الفلاتر.",
    more: "عرض الأقدم",
    showMessage: "عرض الرسالة",
    hideMessage: "إخفاء الرسالة",
    received: "تاريخ الاستلام",
    age: (d, h) => (d > 0 ? `منذ ${d} يوم و${h} ساعة` : `منذ ${h} ساعة`),
    reference: "الرقم المرجعي",
    from: "المرسل",
    email: "البريد الإلكتروني",
    organization: "المؤسسة",
    message: "الرسالة",
    count: (n) => `المعروض: ${n}`,
    changeStatus: "تغيير الحالة",
    save: "حفظ الحالة",
    saving: "جارٍ الحفظ…",
    // The Latin reference sits in a bidi isolate (FSI ... PDI), so it does not flip the line.
    saved: (ref, st) => `\u2068${ref}\u2069: أصبحت الحالة ${st}.`,
    conflict: "غيّر شخص آخر هذا الطلب في الأثناء. اعرض القائمة من جديد ثم حاول مرة أخرى.",
    noChange: "هذه هي الحالة الحالية، لا يوجد ما يُحفظ.",
    saveFailed: "تعذّر حفظ الحالة.",
    assignee: "المسؤول",
    unassigned: "لا أحد",
    assign: "تعيين",
    assigned: (ref, who) => `${ref}: صار المسؤول ${who}.`,
    assignConflict: "غيّر شخص آخر المسؤول في الوقت نفسه. اعرض القائمة من جديد ثم أعد المحاولة.",
    assignFailed: "تعذّر حفظ المسؤول.",
    exportCsv: "تصدير CSV",
    exporting: "جارٍ تجهيز الملف…",
    exportDone: "تم تنزيل الملف. يحتوي على أحدث العملاء المحتملين بحسب الفلاتر المعروضة، بحد أقصى 5000. الخلايا التي تبدأ بـ = أو + أو - أو @ تُسبق بفاصلة عليا حتى لا ينفذها برنامج الجداول.",
    exportTruncated: "تم تنزيل الملف، لكنه يتوقف عند أحدث 5000 من العملاء المحتملين. ضيّق الفلاتر للحصول على الباقي.",
    exportFailed: "تعذّر إنشاء الملف.",
    exportLimited: "عدد مرات التصدير كبير حاليًا. يمكنك التصدير حتى 10 مرات في الساعة. انتظر قليلًا ثم حاول مرة أخرى.",
    // Arabic number agreement: 1 دقيقة واحدة, 2 دقيقتين, 3-10 دقائق, 11+ دقيقة.
    exportLimitedIn: (m) => `عدد مرات التصدير كبير حاليًا. يمكنك التصدير حتى 10 مرات في الساعة. حاول مرة أخرى بعد ${m === 1 ? "دقيقة واحدة" : m === 2 ? "دقيقتين" : m <= 10 ? `${m} دقائق` : `${m} دقيقة`}.`,
    statuses: { received: "مستلم", triaged: "تم الفرز", assigned: "مُسند", in_progress: "قيد المعالجة", resolved: "تم الحل", closed: "مغلق" },
    kinds: { general: "عام", "product-help": "مساعدة في منتج", partnership: "شراكة", government: "جهة حكومية", enterprise: "قطاع الأعمال", waitlist: "قائمة الانتظار" },
  },
  audit: {
    tab: "سجل التدقيق",
    heading: "سجل التدقيق",
    intro: "كل إجراء للموظفين وكل تسجيل دخول وكل محاولة مرفوضة، الأحدث أولًا. لا يمكن تعديل السجلات.",
    result: "النتيجة",
    from: "من (تاريخ UTC)",
    to: "إلى (تاريخ UTC)",
    all: "الكل",
    apply: "عرض",
    loading: "جارٍ تحميل سجل التدقيق…",
    failed: "تعذّر تحميل سجل التدقيق.",
    empty: "لا توجد سجلات بهذه الفلاتر.",
    more: "عرض الأقدم",
    count: (n) => `المعروض: ${n}`,
    when: "الوقت",
    who: "المنفّذ",
    action: "الإجراء",
    target: "الهدف",
    change: "التغيير",
    badDates: "يجب أن يكون تاريخ البداية في يوم النهاية أو قبله.",
    results: { success: "تم", denied: "مرفوض", failed: "فشل" },
    actors: { staff: "موظف", break_glass: "رمز الطوارئ", anonymous: "غير مسجّل الدخول", server_cli: "أداة الخادم" },
    actions: {
      "auth:login": "تسجيل الدخول", "auth:login-mfa": "رمز تسجيل الدخول", "auth:logout": "تسجيل الخروج",
      "auth:mfa-setup": "بدء إعداد التحقق بخطوتين", "auth:mfa-verify": "تأكيد التحقق بخطوتين",
      "auth:mfa-step-up": "تحقق برمز لإجراء حساس", "auth:mfa-backup-codes": "رموز احتياطية جديدة", "auth:setup": "إعداد حساب من رابط دعوة",
      "staff:create": "إنشاء حساب موظف",
      "staff:mfa-reset": "إعادة ضبط الدخول بخطوتين (أداة الخادم)",
      "staff:mfa-key-rotate": "تغيير مفتاح الدخول بخطوتين (أداة الخادم)",
      "staff:passphrase-reset": "إعادة تعيين كلمة السر (أداة الخادم)",
      "staff:manage": "تعطيل حساب موظف أو استعادته",
      "leads:export": "تصدير العملاء المحتملين إلى ملف CSV",
      "flags:view": "عرض مفاتيح الموقع",
      "flags:manage": "تغيير مفتاح في الموقع",
      "pages:view": "عرض نصوص الصفحات",
      "pages:edit-draft": "حفظ مسودة نص صفحة أو حذفها",
      "pages:publish": "نشر نص صفحة أو إعادته",
    },
  },
  privacy: {
    tab: "طلبات الخصوصية",
    heading: "طلبات الخصوصية",
    intro: "الطلبات الواردة من صفحة طلبات الخصوصية، الأحدث أولًا. تحقّق من هوية الشخص قبل مشاركة أي بيانات أو تعديلها أو حذفها. هذه الشاشة للعرض فقط.",
    status: "الحالة",
    all: "الكل",
    apply: "عرض",
    loading: "جارٍ تحميل طلبات الخصوصية…",
    failed: "تعذّر تحميل طلبات الخصوصية.",
    empty: "لا توجد طلبات خصوصية بهذا الفلتر.",
    more: "عرض الأقدم",
    count: (n) => `المعروض: ${n}`,
    received: "تاريخ الاستلام",
    reference: "الرقم المرجعي",
    type: "الطلب",
    from: "المرسل",
    email: "البريد الإلكتروني",
    related: "رقمه المرجعي",
    language: "اللغة",
    message: "الرسالة",
    showMessage: "عرض الرسالة",
    hideMessage: "إخفاء الرسالة",
    verified: "تم التحقق من الهوية",
    notVerified: "لم يتم التحقق من الهوية بعد",
    readOnly: "يستطيع دورك قراءة الطلبات دون تعديلها.",
    work: "العمل على هذا الطلب",
    keepStatus: "إبقاء الحالة الحالية",
    nextStatus: "النقل إلى",
    identityChecked: "تم التحقق من الهوية",
    assignedTo: "تحديد المسؤول (يحل محل الاسم المحفوظ ولا يظهر في هذه القائمة)",
    note: "ملاحظة جديدة للفريق تحل محل المحفوظة (لا تُرسل إلى صاحب الطلب ولا تظهر في هذه القائمة)",
    save: "حفظ",
    saving: "جارٍ الحفظ…",
    saved: (ref) => `${ref}: تم الحفظ.`,
    conflict: "هذا التغيير غير مسموح الآن، أو غيّر شخص آخر الطلب في الوقت نفسه. اعرض القائمة من جديد ثم أعد المحاولة.",
    saveFailed: "تعذّر حفظ التغيير.",
    gate: "طلبات الاطلاع والتصحيح والحذف تحتاج إلى التحقق من الهوية قبل تنفيذها أو إكمالها.",
    noChange: "لا يوجد ما يُحفظ.",
    statuses: { received: "مستلم", identity_verification: "جارٍ التحقق من الهوية", in_review: "قيد المراجعة", action_in_progress: "جارٍ التنفيذ", completed: "مكتمل", rejected: "مرفوض" },
    types: { access: "الاطلاع على بياناتي", correction: "تصحيح بياناتي", deletion: "حذف بياناتي", "withdraw-consent": "سحب الموافقة", question: "سؤال" },
    languages: { en: "الإنجليزية", ar: "العربية" },
  },
  outbox: {
    tab: "الإشعارات",
    heading: "صندوق الإشعارات",
    intro: "كل رسالة وضعها الموقع في الطابور للفريق (عميل محتمل جديد، طلب خصوصية جديد)، الأحدث أولًا. تظهر الرسائل الفاشلة مع السبب بكلمات آمنة. لا يضيع العميل أو الطلب نفسه إذا فشلت الرسالة.",
    status: "الحالة",
    all: "الكل",
    apply: "عرض",
    loading: "جارٍ تحميل الإشعارات…",
    failed: "تعذّر تحميل الإشعارات.",
    empty: "لا توجد إشعارات بهذا الفلتر.",
    more: "عرض الأقدم",
    count: (n) => `المعروض: ${n}`,
    created: "وقت الإضافة",
    reference: "بخصوص",
    attempts: "المحاولات",
    nextTry: "المحاولة التالية",
    delivered: "وقت التسليم",
    lastError: "آخر مشكلة",
    readOnly: "يستطيع دورك قراءة هذه القائمة دون إعادة الإرسال.",
    resend: "إعادة محاولة الإرسال",
    retrying: "جارٍ إعادته إلى قائمة الانتظار…",
    retried: "عاد إلى قائمة الانتظار، ويُرسل في التشغيل التالي.",
    retryConflict: "لم يعد هذا الحدث ينتظر إعادة المحاولة. اعرض القائمة من جديد.",
    retryFailed: "تعذّرت إعادة الحدث إلى قائمة الانتظار.",
    retryHint: "زر إعادة محاولة الإرسال يعيد الحدث المتوقف إلى قائمة الانتظار، ولا يُرسل شيء قبل التشغيل التالي.",
    noChannel: "لم تُضبط قناة إرسال على الخادم، لذلك تبقى الرسائل في الانتظار ولا يُرسل شيء. العملاء والطلبات محفوظة في كل الأحوال.",
    noChannelHttp: "تم ضبط رابط ويب هوك على الخادم، لكنه ليس عنوان https صالحًا، ولذلك يتم تجاهله. يجب أن يبدأ بـ https. حتى ذلك الحين تبقى الرسائل في الانتظار ولا يُرسل شيء. العملاء والطلبات محفوظة في كل الأحوال.",
    statuses: { pending: "في الانتظار", delivering: "جارٍ الإرسال", delivered: "تم التسليم", failed: "فشل، ستتم إعادة المحاولة", dead_letter: "توقفت المحاولات" },
    types: { "lead.created": "عميل محتمل جديد", "privacy_request.created": "طلب خصوصية جديد" },
  },
  consent: {
    tab: "سجلات الموافقة",
    heading: "سجلات الموافقة",
    intro: "أعداد أحداث الموافقة المسجّلة. يحتفظ كل حدث بإصدار السياسة ووقته، ولا تظهر هنا أي أسماء.",
    loading: "جارٍ تحميل سجلات الموافقة…",
    failed: "تعذّر تحميل سجلات الموافقة.",
    empty: "لا توجد أحداث موافقة مسجّلة بعد.",
    byType: "حسب الحدث والإجابة",
    byVersion: "حسب إصدار السياسة",
    event: "الحدث",
    result: "الإجابة",
    policy: "السياسة",
    version: "الإصدار",
    count: "عدد الأحداث",
    noVersion: "بدون إصدار",
    events: { terms_acceptance: "قبول الشروط", privacy_acknowledgement: "الإقرار بإشعار الخصوصية", privacy_notice_presented: "عرض إشعار الخصوصية", marketing_consent: "أخبار المنتجات بالبريد", cookie_choice: "اختيار ملفات الارتباط" },
    statuses: { granted: "نعم", denied: "لا", withdrawn: "مسحوبة" },
    policies: { privacy: "سياسة الخصوصية", terms: "شروط الاستخدام", cookies: "سياسة ملفات الارتباط" },
  },
  policies: {
    tab: "السياسات",
    heading: "سياسات الموقع",
    intro: "كل سياسة بالإنجليزية والعربية: النص المدمج والإصدار المنشور حاليًا. من يملك صلاحية النشر يرى السجل ويعاين النص وينشر الإصدار المدمج.",
    loading: "جارٍ تحميل السياسات…",
    failed: "تعذّر تحميل السياسات.",
    empty: "لم تُرجَع أي سياسات.",
    count: (n) => `المعروض: ${n}`,
    baseline: "الإصدار المدمج",
    published: "الإصدار المنشور",
    notPublished: "غير منشورة",
    effective: "تسري من",
    versions: "الإصدارات المحفوظة",
    readOnly: "يستطيع دورك قراءة السياسات دون تعديلها أو نشرها.",
    types: { privacy: "سياسة الخصوصية", terms: "شروط الاستخدام", cookies: "سياسة ملفات الارتباط", refunds: "سياسة الاسترداد", payments: "سياسة الدفع", "ai-use": "سياسة استخدام الذكاء الاصطناعي", "privacy-requests": "طلبات الخصوصية" },
    approvals: { draft: "مسودة", in_review: "قيد المراجعة", published: "منشورة", retired: "متقاعدة" },
    publish: {
      history: "السجل",
      preview: "معاينة",
      publish: "نشر",
      cancel: "إلغاء",
      loading: "جارٍ التحميل…",
      historyHeading: "الإصدارات المحفوظة بهذه اللغة",
      historyEmpty: "لم يُنشر شيء بهذه اللغة بعد.",
      historyFailed: "تعذّر تحميل السجل.",
      saved: "تاريخ الحفظ",
      previewHeading: "النص المعروض للمعاينة",
      previewNone: "لم يُرجَع أي نص.",
      previewFailed: "تعذّرت المعاينة.",
      previewVersion: "الإصدار المعروض",
      previewBuiltIn: (builtIn) => `هذا هو النص المدمج، الإصدار ${builtIn}: النص نفسه الذي يجعله النشر منشورًا.`,
      confirmReplaces: (live) => `المنشور الآن: الإصدار ${live}. سيحل محله النص المدمج المعروض في المعاينة.`,
      confirm: (policy, language, version) => `نشر ${policy} (${language}) الإصدار ${version}؟`,
      confirmHint: "سيصبح النص المدمج هو النص المنشور بهذه اللغة. يُحفظ الإجراء في سجل التدقيق، ويبقى الإصدار المنشور حاليًا في السجل. لا تنشر إلا نصًا وافق عليه المالك أو المستشار القانوني.",
      confirmButton: "نشر",
      saving: "جارٍ النشر…",
      done: (policy, language, version) => `تم نشر ${policy} (${language}) الإصدار ${version}.`,
      refused: "لم يتم الإجراء. لم يقبل الخادم هذا الإصدار.",
      failed: "تعذّر نشر السياسة.",
      statuses: { current: "منشور حاليًا", retired: "متقاعد" },
    },
    editor: {
      edit: "تعديل النص",
      heading: "تعديل النص (مسودة)",
      loading: "جارٍ تحميل النص…",
      failed: "تعذّر تحميل النص.",
      fromDraft: "هذه هي المسودة المحفوظة، وهي ليست منشورة.",
      fromCurrent: "هذا هو النص المعمول به الآن. الحفظ ينشئ مسودة، ولا يُنشر شيء حتى ينشره المشرف العام.",
      title: "العنوان",
      scope: "النطاق",
      appliesTo: "ينطبق على",
      sectionHeading: (n) => `عنوان القسم ${n}`,
      sectionBody: (n) => `نص القسم ${n}`,
      bodyHint: "فقرة واحدة في كل جزء، واترك سطرًا فارغًا بين الفقرات.",
      reason: "سبب هذا التغيير (من 5 إلى 200 حرف، ويُحفظ في سجل التدقيق)",
      save: "حفظ المسودة",
      saving: "جارٍ الحفظ…",
      saved: "حُفظت المسودة، وهي ليست منشورة.",
      discard: "حذف المسودة",
      discarded: "حُذفت المسودة.",
      refused: "رُفضت المسودة: يحتاج كل حقل إلى نص ضمن الحدود، مع ذكر السبب.",
      saveFailed: "تعذّر حفظ المسودة.",
      publishDraft: "نشر المسودة",
      version: "اسم الإصدار الجديد",
      versionHint: "مثال: 2026-12-15-r1. يجب أن يختلف عن الإصدار المنشور.",
      confirm: (policy, language, version) => `هل تنشر نص مسودة ${policy} (${language}) بالإصدار ${version}؟`,
      confirmHint: "لا تنشر إلا نصًا وافق عليه المستشار القانوني. تصبح المسودة هي النص المنشور ثم تُحذف.",
      published: (policy, language, version) => `${policy} (${language}) الإصدار ${version} منشور الآن.`,
      publishRefused: "رُفض النشر: تحقق من اسم الإصدار، أو احفظ المسودة من جديد.",
      publishFailed: "تعذّر نشر المسودة.",
    },
    languages: { en: "الإنجليزية", ar: "العربية" },
  },
  health: {
    tab: "صحة النظام",
    heading: "صحة النظام",
    intro: "ما يعرفه الخادم الآن. لا شيء هنا مُخمَّن: الرقم الذي تتعذّر قراءته يُذكر بوضوح.",
    loading: "جارٍ تحميل صحة النظام…",
    failed: "تعذّر تحميل صحة النظام.",
    readOnly: "هذه الشاشة للعرض فقط. وهي ليست مراقبة مباشرة.",
    statusTitle: "الحالة العامة",
    overall: "الحالة الإجمالية",
    monitoring: "المراقبة المباشرة",
    on: "مفعّلة",
    off: "غير مفعّلة",
    incidents: "الحوادث المسجّلة",
    database: "قاعدة البيانات",
    dbOk: "تستجيب",
    dbDown: "لم تستجب",
    components: "المنتجات",
    checked: "آخر فحص",
    never: "لم يُفحص قط",
    outbox: "صندوق الإشعارات",
    unreadable: "تعذّرت القراءة",
    channel: "قناة الإرسال",
    asOf: "وقت القراءة (UTC)",
    states: { operational: "يعمل", trouble: "يواجه مشكلة" },
    channels: { webhook: "مضبوطة (ويب هوك https)", invalid_webhook: "ويب هوك مضبوط لكنه ليس https، ويتم تجاهله", none: "غير مضبوطة" },
  },
  staff: {
    tab: "الموظفون",
    heading: "حسابات الموظفين",
    intro: "كل من يمكنه الدخول إلى منطقة الفريق. يراها المدير العام فقط. لا تُعرض كلمات المرور ولا أسرار المصادقة أبدًا.",
    loading: "جارٍ تحميل الموظفين…",
    failed: "تعذّر تحميل قائمة الموظفين.",
    empty: "لم يتم إرجاع أي حساب.",
    count: (n) => (n === 1 ? "حساب واحد معروض" : `${n} حسابات معروضة`),
    email: "البريد الإلكتروني",
    role: "الدور",
    mfa: "الدخول بخطوتين",
    mfaOn: "مفعّل",
    mfaOff: "غير مفعّل",
    state: "الحساب",
    active: "نشط",
    disabled: "معطّل",
    pending: "تمت دعوته ولم يُكمل الإعداد بعد",
    lockedUntil: "مقفل حتى",
    notLocked: "غير مقفل",
    created: "تاريخ الإنشاء",
    lastSignIn: "آخر دخول",
    never: "لا يوجد دخول مسجّل",
    readOnly: "دعوة موظفين جدد تأتي في خطوة لاحقة.",
    disable: "تعطيل الحساب",
    restore: "استعادة الحساب",
    reasonLabel: "السبب (مطلوب)",
    reasonHint: "يُحفظ في سجل التدقيق. لا تكتب بيانات شخصية.",
    confirmDisable: (name) => `تعطيل حساب ${name}؟ سيتم إخراجه الآن ولن يستطيع الدخول حتى تتم استعادته.`,
    confirmRestore: (name) => `استعادة حساب ${name}؟ سيستطيع الدخول مرة أخرى.`,
    confirm: "تأكيد",
    cancel: "إلغاء",
    saving: "جارٍ الحفظ…",
    reasonRequired: "اكتب السبب أولًا.",
    doneDisabled: (name) => `تم تعطيل حساب ${name}.`,
    doneRestored: (name) => `تمت استعادة حساب ${name}.`,
    refused: "لم يتم الإجراء. لا يمكنك تعطيل حسابك ولا آخر مدير عام نشط.",
    saveFailed: "تعذّر حفظ التغيير.",
    changeRole: "تغيير الدور",
    roleLabel: "الدور الجديد",
    sameRole: "اختر دورًا مختلفًا.",
    refusedRole: "لم يتم الإجراء. لا يمكنك تغيير دورك ولا خفض دور آخر مدير عام نشط.",
    confirmRole: (name, from, to) => `تغيير دور ${name} من ${from} إلى ${to}؟ سيتم إنهاء جلسة هذا الحساب الآن، وتسري الصلاحيات الجديدة عند الدخول مجددًا.`,
    doneRole: (name, role) => `أصبح دور ${name}: ${role}.`,
  },
  tabs: { label: "أقسام الموظفين", overview: "نظرة عامة", groups: { work: "العمل", people: "الأشخاص والخصوصية", system: "النظام" } },
  env: { product: "إدارة بوابة يوزام", label: "البيئة", names: { production: "نسخة الإنتاج", development: "نسخة التطوير", test: "نسخة الاختبار" } },
  states: {
    loading: "جارٍ التحميل…",
    empty: "لا يوجد شيء لعرضه بعد.",
    error: "تعذّر التحميل.",
    forbidden: "دورك لا يملك صلاحية عرض هذا.",
    stale: "قد تكون هذه المعلومات قديمة. لم ينجح آخر تحديث.",
    retry: "حاول مرة أخرى",
    lastUpdated: "آخر تحديث",
    filtersPending: "غيّرت فلترًا. اضغط عرض لتطبيقه. القائمة أدناه هي القديمة.",
  },
  stepUp: {
    heading: "أكّد أنك أنت",
    intro: "هذا الإجراء يحتاج رمزًا جديدًا من تطبيق المصادقة أو رمزًا احتياطيًا.",
    code: "الرمز أو الرمز الاحتياطي",
    submit: "تأكيد",
    cancel: "إلغاء",
    bad: "الرمز غير صحيح.",
  },
  timeout: {
    heading: "هل ما زلت هنا؟",
    body: (m) => `سيتم إخراجك خلال ${m} دقيقة تقريبًا لعدم وجود نشاط.`,
    stay: "ابقَ متصلًا",
    signOut: "اخرج الآن",
  },
  errors: {
    network: "تعذّر الوصول إلى الخادم. تحقق من الاتصال وحاول مرة أخرى.",
    tooMany: "محاولات كثيرة. انتظر بضع دقائق ثم حاول مرة أخرى.",
    unavailable: "هذا غير متاح الآن. حاول لاحقًا.",
    generic: "حدث خطأ. حاول مرة أخرى.",
    signOutFailed: "لم يكتمل الخروج. حاول مرة أخرى، أو أغلق المتصفح.",
  },
  loading: "جارٍ تحميل منطقة الفريق…",
  noScript: "منطقة الفريق تحتاج JavaScript. فعّله ثم أعد تحميل الصفحة.",
  roles: { super_admin: "مدير عام", admin: "مدير", lead_inbox_agent: "موظف صندوق العملاء" },
  permissions: {
    "leads:view": "عرض العملاء المحتملين",
    "leads:assign": "إسناد العملاء المحتملين",
    "leads:update-status": "تغيير حالة العميل المحتمل",
    "privacy_requests:view": "عرض طلبات الخصوصية",
    "privacy_requests:assign": "إسناد طلبات الخصوصية",
    "privacy_requests:answer": "الرد على طلبات الخصوصية",
    "privacy_requests:close": "إغلاق طلبات الخصوصية",
    "consent:view": "عرض سجلات الموافقة",
    "outbox:view": "عرض صندوق الرسائل الصادرة",
    "outbox:retry": "إعادة إرسال الرسائل الصادرة",
    "policies:view": "عرض السياسات",
    "policies:edit-draft": "تعديل مسودات السياسات",
    "policies:publish": "نشر السياسات",
    "audit:view": "قراءة سجل التدقيق",
    "overview:view": "عرض أرقام النظرة العامة",
    "health:view": "عرض صحة النظام",
    "staff:view": "عرض حسابات الموظفين",
    "staff:manage": "تعطيل حسابات الموظفين واستعادتها وتغيير أدوارها",
    "leads:export": "تصدير العملاء المحتملين كملف CSV",
    "flags:view": "عرض مفاتيح الموقع",
    "flags:manage": "تغيير مفتاح في الموقع",
    "pages:view": "عرض مسودات نصوص الصفحات",
    "pages:edit-draft": "تعديل نصوص الصفحات كمسودة",
    "pages:publish": "نشر نصوص الصفحات",
  },
};

export const adminCopy: Record<AdminLocale, AdminCopy> = { en, ar };

/** Same as lib/api/staff-session.ts SESSION_IDLE_MS (test checks it). Kept here so the browser bundle needs no server code. */
export const ADMIN_IDLE_MS = 30 * 60_000;
export const ADMIN_WARN_BEFORE_MS = 2 * 60_000;

export type AdminSection = "overview" | "leads" | "privacy" | "consent" | "outbox" | "policies" | "health" | "staff" | "audit";

// Nav groups (LM-ADM-10c). Each section keeps the permission the shell already
// checks; Overview needs none. A group with no visible section is dropped.
/** The one section -> permission map (null = every signed-in staff). The nav uses it; test/admin-layout.test.ts checks it and every render guard in admin-app.tsx against one written-out table. */
export const SECTION_PERMISSION: Record<AdminSection, Permission | null> = {
  overview: null, leads: "leads:view", privacy: "privacy_requests:view", consent: "consent:view", staff: "staff:view",
  outbox: "outbox:view", health: "health:view", audit: "audit:view", policies: "policies:view",
};

const NAV_GROUPS: { id: "work" | "people" | "system"; sections: AdminSection[] }[] = [
  { id: "work", sections: ["overview", "leads"] },
  { id: "people", sections: ["privacy", "consent", "staff"] },
  { id: "system", sections: ["outbox", "health", "audit", "policies"] },
];

export function adminNavGroups(permissions: readonly Permission[]): { id: "work" | "people" | "system"; sections: AdminSection[] }[] {
  const allowed = (s: AdminSection) => { const p = SECTION_PERMISSION[s]; return p === null || permissions.includes(p); };
  return NAV_GROUPS
    .map((g) => ({ id: g.id, sections: g.sections.filter(allowed) }))
    .filter((g) => g.sections.length > 0);
}

/** Environment word for the top bar. shortcut: only NODE_ENV is known to the browser bundle, so a staging copy built for production says Production; add a build-time name if that matters. */
export function adminEnvName(mode: string | undefined): "production" | "development" | "test" {
  return mode === "production" ? "production" : mode === "test" ? "test" : "development";
}

/** Arabic-Indic and Eastern Arabic-Indic digits to 0-9 (the server does the same). */
export function westernDigits(text: string): string {
  return text
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06f0-\u06f9]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}
