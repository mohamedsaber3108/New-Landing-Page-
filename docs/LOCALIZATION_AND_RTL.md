# Localization and RTL

- Languages: English (`lib/copy/en.ts`) and Arabic (`lib/copy/ar.ts`). Docs strings: `lib/docs/ui.ts`; Docs content: `content/docs/en` and `content/docs/ar` (55 pages each).
- Locale: cookie `usam-locale`; the same URL serves both. Arabic sets `dir="rtl"` and the `locale-ar` class.
- Fonts: Arabic only, self-hosted, `unicode-range` limited (`app/fonts.css`).
- Tests that guard this:
  - `test/copy-parity.test.ts`: EN and AR have the same keys. It caught the missing Arabic `directoryLabels.changelog` in this branch; fixed.
  - `test/arabic-coverage.test.ts`: no English words left in Arabic pages. It caught "CSS وSVG" and "/docs" in the Arabic changelog text; reworded.
  - `e2e/arabic.spec.mjs` passed.
- New Arabic strings in this branch: "تعلّم" (Learn), "إنشاء حساب" (Sign up), "سجل التغييرات" (Changelog).

Open point: search engines only see English because the locale is a cookie (opportunity O-14).
