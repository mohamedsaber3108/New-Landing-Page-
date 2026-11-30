// Error text for the public forms (order 017 full Arabic). The API answers in
// English; an Arabic visitor gets Arabic text chosen by HTTP status instead.
// English keeps the server message.
const AR = {
  tooMany: "محاولات كثيرة. انتظر قليلًا ثم حاول مرة أخرى.",
  failed: "حدث خطأ من جهتنا. حاول مرة أخرى بعد قليل.",
} as const;

export function formErrorText(locale: "en" | "ar", status: number, serverMessage: string | undefined, fallback: string): string {
  if (locale !== "ar") return serverMessage ?? fallback;
  if (status === 429) return AR.tooMany;
  if (status >= 400 && status < 500) return fallback;
  return AR.failed;
}
