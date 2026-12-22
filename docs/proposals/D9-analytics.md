# D9: Privacy-friendly analytics (proposal only, nothing installed)

Owner approval is needed before any step below. This file changes nothing on the site or the server.

## Recommendation

Umami, self-hosted, on the same EC2 server as the site.

| | Umami | Plausible Community Edition |
| --- | --- | --- |
| Parts to run | the Umami app (Node) and PostgreSQL | the app, PostgreSQL and ClickHouse, in Docker |
| Weight | light | heavier (ClickHouse needs more memory and disk) |
| Cookies | none by default | none |
| Fit for this server | good | risky: the server disk was 43% full of 13.4 GB on 2026-12-16 |

Plausible CE is the better product for very large traffic. For this site, the smaller parts count and the disk limit favour Umami. Check both projects' current install notes before the install; the figures above come from this repo's server report and general knowledge, not from a live check.

## What it would count

Page views, referrers, country and device type, per page. No cookies, no stored IP address, no user id. It would not track forms, names or anything typed.

## Install steps (for the owner to approve, then run on the site server)

1. Take an EBS snapshot. Check free disk: it must be above 5 GB.
2. Create a database and user for Umami in PostgreSQL (install PostgreSQL first if the server has none).
3. Download the Umami release, set `DATABASE_URL` and a long random `APP_SECRET` in its own env file (never in this repo), build it and run it as a systemd service bound to `127.0.0.1` on a free port.
4. Add an nginx server block for `stats.usamif.com` that proxies to that port, with TLS like the main site. Add the DNS record.
5. Open Umami once, change the default admin password at once, create the website entry for `usamif.com` and copy its website id.
6. Back up the Umami database with the same job that backs up the site.

## Site change (a separate PR after approval)

The page policy is `script-src 'self' 'nonce-...' 'strict-dynamic'` and `connect-src 'self'` (`proxy.ts`). With `strict-dynamic`, a host name in `script-src` is ignored, so the tracker must be added by a script that already carries the nonce, or carry the nonce itself.

1. Add one small component that, after the visitor accepts analytics, adds `<script defer src="https://stats.usamif.com/script.js" data-website-id="...">` and copies the page nonce onto it (the same way `components/pwa-install.tsx` already does).
2. `connect-src`: add `https://stats.usamif.com` (the tracker sends its beacon there).
3. `img-src`: no change.
4. Add a test that the policy still has no `unsafe-inline` for scripts and that the script is added only after consent.

## Consent rules to check first (owner and legal review)

- The cookie banner has categories today. Decide whether cookie-free counting needs consent in your markets, or only a notice. This file does not give a legal answer.
- Add the analytics tool, its host and what it counts to the Privacy policy and the Cookie policy text (EN and AR) through the admin policy editor, with MFA, before switching it on.
- Keep a switch in admin (the site flags screen) so analytics can be turned off without a deploy.

## Cost and risk

No licence cost. Costs: server memory and disk, plus about half a day to install and test. Risk: a second public service on the server. Undo: stop the service, remove the nginx block and the component.
