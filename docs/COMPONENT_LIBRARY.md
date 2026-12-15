# Component library

| Area | Location | Notes |
|---|---|---|
| UI primitives | `components/ui/` (61 files) | shadcn-style, Radix / Base UI underneath |
| Site shell | `components/usam-site.tsx`, `nav-menu.tsx`, `nav-link.tsx`, `site-footer.css` | Header, discovery strip, footer (5 columns) |
| Logo | `components/usam-logo.tsx` | Only way to show the logo; see `docs/usam-logo-component.md` |
| Info pages | `components/page-content.tsx` | Renders every route in `data/products.ts`; `/changelog` list and `/pricing` cards added here |
| Prices | `components/package-cards.tsx`, data in `lib/marketing/prices.ts` | Published prices only |
| Changelog data | `lib/marketing/changelog.ts` | One entry per merged PR, EN and AR |
| Forms | `contact-lead-form.tsx`, `enquiry-form.tsx`, `privacy-request-form.tsx`, `waitlist-form.tsx`, `field-error.tsx` | Labels, autocomplete, aria-live results |
| Consent | `cookie-consent.tsx`, `legal-acceptance.tsx` | |
| Docs portal | `components/docs/` (shell, search, toc, views, islands, icons) | "Sign up" button class `docs-signup`; "Learn" link in the sidebar |
| Admin | `components/admin/` | Staff, leads, outbox, audit, policies, privacy, health |
| Motion | `motion-effects.tsx`, `scroll-reveal.tsx`, `components/anim/` | CSS only, reduced-motion aware |
| PWA | `pwa-install.tsx` | Install button |

Removed in this branch: `components/marketing/` (preview-only components).
