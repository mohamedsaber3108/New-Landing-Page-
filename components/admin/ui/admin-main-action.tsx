"use client";

// P1.5: the main action at the inline-end of every page header. It moves focus to the screen's main
// control (an element marked data-main-action), or, on a read-only screen, loads the screen again.
export function MainAction({ label, kind, onReload }: { label: string; kind: "focus" | "reload"; onReload: () => void }) {
  const run = () => {
    if (kind === "focus") {
      const el = document.querySelector<HTMLElement>("#main-content [data-main-action]");
      if (el) { el.scrollIntoView({ block: "center" }); el.focus(); return; }
    }
    onReload();
  };
  return <button type="button" className="admin-button" onClick={run} data-page-action="">{label}</button>;
}
