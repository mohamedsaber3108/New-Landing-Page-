# Phase 7 checklist

Prices and checkout stay off. Nothing here deploys or publishes prices.

| Step | State | Proof |
|---|---|---|
| 7.1 Goal finder `/start` | Done | `lib/goal/rules.ts`, `components/tools/free-tools.tsx`, `test/phase7-tools.test.ts`; seven coded questions, safe result codes, child path stays in Kids |
| 7.2 One task `/try` | Done | Five keyboard buttons, EN/AR copy, no account, Education link |
| 7.3 Offer safety `/offer-check` | Done | `lib/tools/offer-check.ts`; 12 fixed yes/no signs; no safe/scam claim |
| 7.4 Price my work `/price-my-work` | Done | `lib/tools/price.ts`; formula tests include zero and large hours |
| 7.5 Finish date `/finish-date` | Done | `lib/tools/finish-date.ts`; Cairo-safe date math and browser `.ics` download |
| 7.6 Templates `/templates` | Done | `lib/tools/templates.ts`; UTF-8 BOM and formula-cell guard |
| 7.7 Job or independent `/job-or-independent` | Done | Equal Career and Freelancing links, no income claims |
| 7.8 Anonymous usage | Done | `0018_usage_days`, `POST/GET /api/v1/usage`, fixed events, no person data; protected by `publicUsage` rate limit; `test/phase7-tools.test.ts` and auth matrix |
| 7.9 Tools page and home cards | Done | `/tools`, three home cards, sitemap paths |

## Owner review

Try `/start` with three goals after CI. Prices and checkout remain off.
