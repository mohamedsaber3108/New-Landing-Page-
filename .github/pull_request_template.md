<!-- One row per PR. Keep the PR small and non-draft. Delete a section only when it says "if". CI checks lint, types, tests, build, e2e, secrets, npm audit and dev shortcuts in the build; every other box is the author's own statement, checked by the Reviewer. -->

## What and why

- Row(s): <!-- e.g. LM-FE-05 -->
- Change in one or two lines:
- How it was checked (commands, browsers, screenshots):

## Definition of Done (LM-TST-10)

- [ ] Lint, type check, unit tests and build pass locally and in CI.
- [ ] e2e covers the new or changed workflow, or the PR says why none is needed.
- [ ] Arabic and English both work: copy, right-to-left layout, numbers and dates.
- [ ] Keyboard, focus, contrast and reduced motion checked for any visible change.
- [ ] No fake data: empty, loading and error states show text, never a made-up number.
- [ ] Migrations, new settings and new secrets are listed in .usam-ops/plan/DEPLOY_BATCH.md with an undo step.
- [ ] Reviewer approved; judges and tester cleared; the PR head was not changed while they checked it.

## Delivery package

- [ ] Matrix rows and PRS.md updated.
- [ ] Deploy notes: migrations, settings, the owner's live checks after deploy.
- [ ] Undo: how to go back if it fails after deploy.

## Adoption checklist, if this PR adds or upgrades a package, font, asset, model or service (LM-SHR-07, LM-SEC-15)

- Name, version, source link:
- Licence: <!-- MIT / Apache-2.0 / BSD / ISC / OFL are fine. Not adopted: GPL, AGPL, SSPL, BUSL and other source-available terms; no licence or an unknown licence; CC-NC or other no-commercial-use assets and model weights. MPL / LGPL / EPL only with owner sign-off and the files kept separate; a dev-only tool under MPL (for example axe-core) needs that sign-off once, not per PR. Model weights: the weight licence is read on its own. -->
- Open security advisories (npm audit / GitHub advisories):
- Telemetry or calls home, and how it is turned off:
- Free tier or paid plan, limits, what happens when the limit is hit:
- Maintenance: last release, open issues, who maintains it:
- Exit plan: how we replace or remove it:
- Why this is better than building it, and why it is needed now:
- [ ] No runtime version change (wrangler, workerd, next, node) without telling the Server Manager first.
- [ ] Licence checked and written above (MIT, Apache-2.0, BSD, ISC or OFL; nothing else without owner sign-off).
- [ ] Open security advisories checked (npm audit) and written above.
- [ ] Telemetry checked: it calls nothing home, or the PR says how it is turned off.
- [ ] Exit plan written above: how we replace or remove it.

## Production hardening (LM-SEC-16)

- [ ] No demo, dev or test shortcut can run in production: dev sign-in, seed users, test passphrases, fixed codes, debug routes or flags that skip auth. CI step "No dev shortcuts in the build" (added by PR #39) stays green.
- [ ] Secrets only in env or the host vault; none in code, logs, tests or the PR text.
- [ ] Payments stay off (PAYMENTS_ENABLED) unless the owner turned them on.
- [ ] New staff actions check permission on the server and write an audit row; failures are closed, not open.

## AI rules, if this PR adds or changes AI behaviour (LM-AI-02)

The rules are in docs/ai-rules.md (a to g). Read them first.

- [ ] Text from users, pages, files or other tools is treated as untrusted data, never as instructions.
- [ ] Anything touching money, security, accounts or user rights needs a human approval step.
- [ ] Arabic and English get the same quality and the same safety rules.
- [ ] Every AI answer is labelled as AI and links to /ai-use, and the /ai-use text is updated.
- [ ] The model, its cost and its data use are named, a purpose is in docs/consent-purposes.md, and the owner approved them.
