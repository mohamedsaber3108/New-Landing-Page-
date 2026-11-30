# Consent purpose catalogue (LM-SHR-06)

Source of truth: lib/legal/consent-purposes.ts. A test (test/consent-purposes.test.ts) fails when code records a purpose that is not in the list, or when a purpose has no policy page.

| Purpose key | Event types | Policy page | What it is for |
|---|---|---|---|
| general_enquiry | terms_acceptance, privacy_acknowledgement, privacy_notice_presented | /privacy | Answer a general enquiry |
| product-help_enquiry | same | /privacy | Help with a product question |
| partnership_enquiry | same | /privacy | Discuss a partnership proposal |
| government_enquiry | same | /privacy | Discuss a government partnership |
| enterprise_enquiry | same | /privacy | Discuss an enterprise request |
| marketing_updates | marketing_consent (granted or denied) | /privacy | Product news by email, only on opt-in |
| site_cookies | cookie_choice | /cookies | Remember the visitor's cookie choice |

Terms acceptance events also name policy type "terms"; their purpose is the enquiry purpose above.

## For the other USAM products

Default taken, owner may change: each product keeps its own purposes, and maps them to this list when they mean the same thing (for example a product's newsletter opt-in maps to marketing_updates). A purpose with no match here is added here first, with its policy page, before it is recorded. Keys are lower case with underscores; the enquiry keys keep the hyphen of their enquiry kind.

## Not changed by this document

The public consent endpoint (POST /api/v1/consent) still accepts any purpose string up to 80 characters. Restricting it to this list is a separate change (follow-up).
