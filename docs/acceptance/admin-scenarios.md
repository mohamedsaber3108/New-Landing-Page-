# Admin acceptance scenarios (LM-TST-04)

The original S-01..S-14 list from the input pack (B4-061) was not found in this repo,
in `docs/`, in `.usam-ops/plan/` or in the status outputs. The numbering below is this
repo's own subset with local numbering; these are NOT the source IDs. The short IDs in
the table and the test names (S-01 to S-14) stand for LM-TST-04-S01 to LM-TST-04-S14.
Rename them if the owner supplies the source list.

Run: `npx vitest run test/admin-acceptance.test.ts test/admin-acceptance-sql.test.ts`.
Browser part (CI e2e job): `e2e/admin-acceptance.spec.mjs`.

| ID | Scenario | Applies here | Where tested | Result |
|---|---|---|---|---|
| S-01 | Denied API: a role without the permission gets 403 with only `error`, never 200 with empty data | yes, every admin read route | `test/admin-acceptance.test.ts` "S-01: ..." | pass |
| S-02 | Unauthenticated call: 401 with a token configured, 403 when none is (fail closed); unknown cookie 401 | yes | `test/admin-acceptance.test.ts` "S-02: ..." | pass |
| S-03 | Hidden URL: a lower role does not see the tab, and the API URL typed in the address bar shows an error, no data | yes (browser) | `e2e/admin-acceptance.spec.mjs` "S-03 ..."; API side is S-01 | pass in CI e2e (run at eb2a947) |
| S-04 | Self-escalation: nobody raises or changes their own role; Admin and Agent get 403 | yes | `test/admin-acceptance.test.ts` and `test/admin-acceptance-sql.test.ts` "S-04: ..." | pass |
| S-05 | Last owner: the last active Super Admin cannot be demoted or disabled (real SQLite, route level) | yes | `test/admin-acceptance-sql.test.ts` "S-05: ..." | pass |
| S-06 | Export refusal: no `leads:export`, no fresh MFA, no reason, 11th export in an hour | yes | `test/admin-acceptance.test.ts` "S-06: ..." | pass |
| S-07 | An unreadable count is an error card, never 0 (server) | yes | `test/admin-acceptance.test.ts` "S-07: ..." | pass |
| S-08 | A failed data load shows an error state, not an empty list or a zero (UI) | yes | `test/admin-acceptance.test.ts` "S-08: ..." and e2e "S-08 ..." | pass |
| S-09 | A denied try is written to the audit log with the actor and no personal data | yes | `test/admin-acceptance.test.ts` "S-09: ..." | pass |
| S-10 | A disabled account or an idle session is refused (401) | yes | `test/admin-acceptance.test.ts` "S-10: ..." | pass |
| S-11 | A write from a foreign or missing Origin is refused (CSRF) | yes | `test/admin-acceptance.test.ts` "S-11: ..." | pass |
| S-12 | A sensitive action without a fresh MFA code gets `step_up_required` and changes nothing | yes | `test/admin-acceptance.test.ts` "S-12: ..." | pass |
| S-13 | A sensitive change without a valid reason is refused (422) and changes nothing | yes | `test/admin-acceptance.test.ts` "S-13: ..." | pass |
| S-14 | An account without MFA (or a half-signed-in session) cannot use the admin API | yes | `test/admin-acceptance.test.ts` "S-14: ..." | pass |

Not run on real D1 or a real browser by the author of these tests; the SQLite file uses
the same drizzle SQL as D1 (as `test/admin-staff-sql.test.ts` does).
