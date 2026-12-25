// Phase 7.3: fixed yes/no job-offer safety signs. No offer text is accepted or stored.
export type OfferAnswers = Record<string, boolean>;
export const OFFER_QUESTIONS = [
  ["money", "Does it ask you to pay money first?"], ["address", "Is there no clear company address?"], ["chat", "Is chat the only way to contact them?"], ["pay", "Is the pay far above similar work?"], ["documents", "Does it ask for ID or bank papers early?"], ["pressure", "Does it pressure you to decide now?"], ["email", "Does it use a free email instead of a company address?"], ["role", "Is the role or work unclear?"], ["interview", "Is there no real interview?"], ["identity", "Can you not confirm the company independently?"], ["guarantee", "Does it promise a job or income guarantee?"], ["secret", "Does it ask you to keep the offer secret?"] as const,
] as const;
export function offerSigns(answers: OfferAnswers): string[] { return OFFER_QUESTIONS.filter(([id]) => answers[id]).map(([,q]) => q); }
export function offerAdvice(signs: string[]): "low" | "check" | "many" { return signs.length >= 4 ? "many" : signs.length > 0 ? "check" : "low"; }
