"use client";

// Shown once, by the server, to a visitor with no saved language whose browser prefers Arabic
// (lib/request-locale.ts offerArabic). It is in the first HTML, so nothing moves on load.
// Both answers use the normal language choice, so both are remembered in usam-locale.
import { useState } from "react";

export function LanguageOffer({ onChoose }: { onChoose: (locale: "en" | "ar") => void }) {
  const [open, setOpen] = useState(true);
  if (!open) return null;
  const choose = (locale: "en" | "ar") => { setOpen(false); onChoose(locale); };
  return (
    <div className="language-offer" role="region" aria-label="Language">
      <p lang="ar" dir="rtl">تحب تكمل بالعربي؟</p>
      <button type="button" lang="ar" onClick={() => choose("ar")}>نعم</button>
      <button type="button" className="is-quiet" onClick={() => choose("en")}>Continue in English</button>
    </div>
  );
}
