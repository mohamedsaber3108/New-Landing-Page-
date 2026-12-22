# D10: Error monitoring for the browser and the server (proposal only, nothing installed)

Owner approval is needed before any step below. This file changes nothing on the site or the server.

## Options

| Option | What you get | Cost |
| --- | --- | --- |
| A. None (today) | The service log on the server, `/api/v1/status`, and the admin System health screen | none |
| B. GlitchTip, self-hosted | Errors from the browser and the server, grouped, with an inbox and e-mail alerts. It accepts the Sentry SDK format | a new service: PostgreSQL, the app, and a worker; check the current GlitchTip install notes for the exact parts |
| C. Uptime Kuma only | A page that tells you when a site is down. It does not catch code errors | very light |

## Recommendation

Start with C on a separate small machine (it must not run on the machine it watches), and decide about B after analytics (D9) is running, because both would share the one server whose disk was 43% full of 13.4 GB on 2026-12-16. If you want error grouping now, choose B, but only after the disk is larger.

The live status check added in part B already finds a product site that returns an error. On 2026-12-22 it found the Freelancing site answering 502.

## If you choose B: install steps

1. Take an EBS snapshot. Free disk must be above 5 GB.
2. Install GlitchTip with its Docker Compose files from the project, with a long random `SECRET_KEY` in an env file outside this repo.
3. Put it on `errors.usamif.com` behind nginx with TLS, and add the DNS record.
4. Create an organization and a project, and copy the DSN. Turn off open sign-up.
5. Back up its database with the same job as the site.

## Site change (a separate PR after approval)

- Browser: a small component, loaded only after consent, that sends errors to the DSN host. `connect-src` gets `https://errors.usamif.com`. The script is added with the page nonce, like `components/pwa-install.tsx`.
- Server: catch route errors in the existing API error helper and post a short report (error name, route, request id). Never send form fields, e-mail addresses, tokens or message text. A test must prove those are removed.
- Privacy: add the tool and what it receives to the Privacy policy text (EN and AR) before it is switched on.

## Risk and undo

Risk: personal data in an error report, and one more public service. Undo: stop the containers, remove the nginx block and the two components.
