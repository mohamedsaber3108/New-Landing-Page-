import type { ReactNode, Ref } from "react";

/** The top of every screen: the title (the one h1), one sentence about what it controls, and the main action at the inline-end. */
export function PageHeader({ title, description, action, headingRef }: { title: string; description: string; action?: ReactNode; headingRef?: Ref<HTMLHeadingElement> }) {
  return (
    <header className="admin-page-header">
      <div className="admin-page-header-text">
        <h1 id="admin-page-title" ref={headingRef} tabIndex={-1}>{title}</h1>
        <p className="admin-page-about">{description}</p>
      </div>
      {action && <div className="admin-page-action">{action}</div>}
    </header>
  );
}
