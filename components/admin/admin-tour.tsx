"use client";

// LM-ADM-14 / P7.2: 5-step text tour, inline (no overlay, the page stays usable).
// The first auto-show does not take focus (the page heading already has it);
// Next, and "Show tour again", move focus to the step heading.
import { useEffect, useId, useRef, useState } from "react";
import type { PaletteCopy } from "@/lib/admin/palette-copy";

export function AdminTour({ copy, autoFocus, onClose }: { copy: PaletteCopy; autoFocus: boolean; onClose: () => void }) {
  const id = useId();
  const [step, setStep] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (step > 0 || autoFocus) heading.current?.focus();
  }, [step, autoFocus]);
  const last = step === copy.steps.length - 1;
  const s = copy.steps[step];
  return (
    <section className="admin-tour" aria-labelledby={`${id}-t`}>
      <p className="admin-hint">{copy.tourLabel}: {copy.step(step + 1, copy.steps.length)}</p>
      <h2 id={`${id}-t`} ref={heading} tabIndex={-1}>{s.title}</h2>
      <p>{s.body}</p>
      <div className="admin-actions">
        <button type="button" className="admin-button" onClick={() => (last ? onClose() : setStep(step + 1))}>{last ? copy.done : copy.next}</button>
        {!last && <button type="button" className="admin-link-button" onClick={onClose}>{copy.skip}</button>}
      </div>
    </section>
  );
}
