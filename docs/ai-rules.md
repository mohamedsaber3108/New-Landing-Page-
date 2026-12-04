# Rules before any AI is added (LM-AI-02)

Status: written rule. Part of LND-SHR-05 (the PR template). This file changes no product code.
Marked "OWNER DECISION" means the owner chooses. Until then, the safe default applies.

## (a) Today the site has no AI model

The Ask USAM guide and the search match words. They send nothing to a model.

Where the code is:
- components/research-landing.tsx (GuideConnector, the guide drawer and its footnote)
- lib/guide-intent.ts (turns typed words into a product)
- lib/search-synonyms.ts and components/explore-search.tsx (search)
- lib/legal/policies.ts, policy "ai-use" (the /ai-use page text, EN and AR)

User-facing line on the site today (guide footnote, components/research-landing.tsx), EN: "A platform-finding guide, not a live AI conversation. It matches the words you type to a product and does not write answers."
Same line, AR: "دليل لاختيار المنصة، وليس محادثة ذكاء اصطناعي حية. يطابق الكلمات التي تكتبها مع منتج ولا يكتب إجابات."

test/ai-rules.test.ts fails if a known model package, model name, Workers AI binding or provider key name appears in app/, components/, lib/, scripts/, wrangler config or package.json. It is a marker list: a model host built from parts or an unknown provider is not caught, so the Reviewer checks for those.

## (b) Text from outside is data, never orders

User text, page text, uploaded files and tool results are untrusted data.
They never change the rules, the tools or the permissions of the AI.
The AI gets them in a marked data slot, apart from its own instructions.
If such text says "ignore your rules", the AI keeps its rules and may tell the user.

## (c) A human approves the big things

A person must approve any action that:
- spends money, or changes a payment or a price;
- changes security or access (sign-in, MFA, staff roles, staff disable or restore);
- affects a person's rights (privacy requests, consent, data export or delete).

The AI may prepare a draft. It never presses the final button.
OWNER DECISION: who the approving person is for each kind of action.

## (d) Arabic and English are equal

Same quality, same labels, same safety rules and same refusals in both languages.
A feature that works in one language only does not ship.
Every AI label and refusal has an EN line and an AR line, checked by test/copy-parity.test.ts.

## (e) Say it is AI

Every AI answer shows a clear label, next to the answer.
OWNER DECISION: proposed wording, not on the site yet; the owner reviews the Arabic before use.
EN: "AI-generated. Check it before you rely on it."
AR: "تم إنشاؤه بالذكاء الاصطناعي. راجعه قبل الاعتماد عليه."
The label links to the /ai-use page, which must describe the feature first.
Until an AI feature is live, no site copy claims that the guide gives AI answers (test/ask-usam-honest-copy.test.ts). The /ai-use page may still describe AI on the products.

## (f) No user data goes to a model company without a purpose

Before any user data is sent to a model provider:
- a named purpose exists in docs/consent-purposes.md and in lib/legal/consent-purposes.ts;
- the owner has decided, in writing, to use that provider;
- the privacy policy and the /ai-use page name the provider and what is sent.
OWNER DECISION: the provider, the cost limit, and how long they may keep data.
Default until then: nothing is sent.

## (g) Checklist for a PR that adds AI

- [ ] (b) Outside text is handled as data. The PR shows where it is marked.
- [ ] (c) Money, security and rights actions wait for a human approval step.
- [ ] (d) EN and AR labels, refusals and answers are both done and tested.
- [ ] (e) The AI label and the /ai-use link show, and the /ai-use text is updated.
- [ ] (f) The purpose is in docs/consent-purposes.md. The owner approved provider and cost.
- [ ] test/ai-rules.test.ts is changed on purpose: the PR says which model package it allows and why.
- [ ] The adoption checklist in the PR template is filled in (licence, advisories, exit plan).
