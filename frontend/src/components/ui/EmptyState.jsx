import { Inbox } from "lucide-react";
import { cn } from "@/lib/cn";

/**
 * Empty state for a list, panel or screen. Pass a lucide icon, a short title
 * and an optional one-line explanation; `action` can hold a Button or Link.
 */
export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action,
  compact = false,
  className,
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-card border border-dashed border-line px-6 text-center",
        compact ? "py-5" : "py-8",
        className,
      )}
    >
      <Icon size={18} aria-hidden="true" className="text-ink-subtle" />
      <p className="mt-3 text-subheading text-ink">{title}</p>
      {description ? (
        <p className="mt-1 max-w-md text-secondary text-ink-muted">
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
