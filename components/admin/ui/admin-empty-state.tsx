import { Inbox } from "lucide-react";
import type { ReactNode } from "react";

/** Nothing to show: say why in one line and give one clear next step (the action), when there is one. */
export function EmptyState({ title, body, action }: { title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="admin-empty" data-state="empty">
      <Inbox size={28} aria-hidden="true" />
      <p className="admin-empty-title">{title}</p>
      {body && <p className="admin-hint">{body}</p>}
      {action && <div className="admin-empty-action">{action}</div>}
    </div>
  );
}
