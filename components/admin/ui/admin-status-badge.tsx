import { CheckCircle2, CircleDot, Clock, Loader, XCircle } from "lucide-react";
import type { ReactNode } from "react";

/** The five states every admin list uses. The word and the icon carry the meaning; colour is only extra. */
export type StatusTone = "new" | "progress" | "waiting" | "done" | "failed";

const ICON: Record<StatusTone, typeof Clock> = { new: CircleDot, progress: Loader, waiting: Clock, done: CheckCircle2, failed: XCircle };

export function StatusBadge({ tone, children }: { tone: StatusTone; children: ReactNode }) {
  const Icon = ICON[tone];
  return (
    <span className={`admin-badge admin-badge-${tone}`} data-tone={tone}>
      <Icon size={14} aria-hidden="true" />
      <span>{children}</span>
    </span>
  );
}
