# Consent purpose catalogue (LM-SHR-06)

Source of truth: lib/legal/consent-purposes.ts. A test (test/consent-purposes.test.ts) scans every file under app/, lib/ and components/ that writes a consent event type, and fails when a purpose written there as a fixed string is not in the list, when a purpose has no policy page, or when the first table below drifts. A second test (test/consent-purposes-doc.test.ts) fails when a purpose key in the code is missing from the "Landing purposes and the shared list" table. A purpose built at run time (the enquiry purposes) is checked through the enquiry kinds. Purposes sent by a browser to POST /api/v1/consent are not checked (see the last section).

| Purpose key | Event types | Policy page | What it is for |
|---|---|---|---|
| general_enquiry | terms_acceptance, privacy_acknowledgement, privacy_notice_presented | /privacy | Answer a general enquiry |
| product-help_enquiry | same | /privacy | Help with a product question |
| partnership_enquiry | same | /privacy | Discuss a partnership proposal |
| government_enquiry | same | /privacy | Discuss a government partnership |
| enterprise_enquiry | same | /privacy | Discuss an enterprise request |
| waitlist_enquiry | same | /privacy | Tell you when a product opens |
| plan-request_enquiry | same | /privacy | Answer a plan request |
| marketing_updates | marketing_consent (granted or denied) | /privacy | Product news by email, only on opt-in |
| site_cookies | cookie_choice | /cookies | Remember the visitor's cookie choice |

Terms acceptance events also name policy type "terms"; their purpose is the enquiry purpose above.

The marketing_updates event is stored today without a policy type or policy version (lib/api/leads.ts). The privacy notice is the page that explains it. Recording the privacy policy version with it is a follow-up.

## Landing purposes and the shared list

Every value comes from the repo. "not in repo" means no file in the repo states it. Nothing here is legal advice. The legal basis column repeats what the privacy policy text (lib/legal/policies.ts, section legal-basis) says. That text is a draft (approval "draft", version 2026-02-draft-1), and it names no legal basis per purpose.

| Purpose id | EN label | AR label | Legal basis as the policy states it | Default | What it controls | Stored in | Retention | Shared id |
|---|---|---|---|---|---|---|---|---|
| `general_enquiry` | Answer a general enquiry | الرد على استفسار عام | Not named. The policy limits use to what is necessary to answer the enquiry | not in repo | Records the terms and privacy events of a general enquiry | consent_events (subject_ref = enquiry reference) | Policy: "only as long as needed". No number. Today nothing is deleted (docs/data-retention.md). Proposal only: enquiry life + 24 months | communications |
| `product-help_enquiry` | Help with a product question | المساعدة في سؤال عن منتج | same as above | not in repo | same, for product help | consent_events | same | communications |
| `partnership_enquiry` | Discuss a partnership proposal | مناقشة مقترح شراكة | same as above | not in repo | same, for partnerships | consent_events | same | communications |
| `government_enquiry` | Discuss a government partnership | مناقشة شراكة مع جهة حكومية | same as above | not in repo | same, for government | consent_events | same | communications |
| `enterprise_enquiry` | Discuss an enterprise request | مناقشة طلب مؤسسة | same as above | not in repo | same, for enterprise | consent_events | same | communications |
| `waitlist_enquiry` | Tell you when a product opens | إبلاغك عند افتتاح منتج | same as above | not in repo | same, for the waitlist. A repeat sign-up (same email + product) records nothing new: no row, no consent event, no opt-in change; the first sign-up's records stand | consent_events | No period set. Today nothing is deleted (docs/data-retention.md). The owner sets a period before the form is placed on a page; the form then states it | communications |
| `plan-request_enquiry` | Answer a plan request | الرد على طلب باقة | same as above | not in repo | same, for the plan request form on /pricing | consent_events | No period set. Today nothing is deleted (docs/data-retention.md). The owner sets a period before the bundle prices show, because the form shows with them | communications |
| `marketing_updates` | Send product news by email (only when you opt in) | إرسال أخبار المنتجات بالبريد (فقط إذا وافقت) | Consent. Policy: separate choice, "off until you opt in", can be withdrawn any time | off | Whether product news email may be sent | consent_events (marketing_consent) and the marketing opt-in field on enquiries | Same policy sentence. No number. Today nothing is deleted | marketing |
| `site_cookies` | Remember your cookie choice | تذكّر اختيارك لملفات الارتباط | Optional cookie: consent. Necessary and functional storage: "necessary" (no named basis) | Optional categories: off. None exist today (OPTIONAL_TECHS is empty) | Records the visitor's cookie choice. Gates optional scripts, and there are none | Browser local storage key usam-consent, plus consent_events (cookie_choice) | Browser key: until reset or cleared. Server rows: no number. Proposal only: 13 months for anonymous rows | necessary |

Shared ids with no landing purpose today (nothing is added by this document):

| Shared id | Landing today |
|---|---|
| `preferences` | No purpose key. The usam-locale and usam-theme browser storage items are listed in lib/consent-manager.ts (STORAGE_ITEMS) and need no consent event. |
| `analytics` | None. The privacy policy says there is no third-party analytics on this site. |

## Suggested steps for other products

Default taken, owner may change.

1. Keep your own purpose list in one file, as landing does in lib/legal/consent-purposes.ts.
2. Give each of your purposes one shared id: necessary, preferences, analytics, marketing or communications.
3. Write the mapping in a table like the one above. Mark any value you cannot find as "not in repo".
4. Do not add a purpose with no shared id. A new shared id is an owner decision: add it here and to SHARED_IDS in test/consent-purposes-doc.test.ts, with its policy page.
5. Keep marketing and analytics off until the visitor opts in.
6. Add a test that fails when a code purpose is missing from your table.
7. Keep keys lower case with underscores. The enquiry keys keep the hyphen of their enquiry kind.

## Not changed by this document

The public consent endpoint (POST /api/v1/consent) still accepts any purpose string up to 80 characters. Restricting it to this list is a separate change (follow-up). The shared ids above are a proposal and are not stored in code or in the database.
