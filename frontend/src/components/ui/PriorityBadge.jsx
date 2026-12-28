import { PRIORITY_LABELS } from "@/lib/constants";
import { cn } from "@/lib/cn";

const STYLES = {
  critical: { badge: "border-critical-line text-critical", dot: "bg-critical" },
  high: { badge: "border-high-line text-high", dot: "bg-high" },
  medium: { badge: "border-medium-line text-medium", dot: "bg-medium" },
  low: { badge: "border-low-line text-low", dot: "bg-low" },
};

const NEUTRAL = { badge: "border-line text-ink-muted", dot: "bg-ink-subtle" };

/**
 * Priority / severity tag. Always includes the text label; the coloured dot
 * is decoration only. Unknown levels fall back to a neutral tag.
 */
export function PriorityBadge({ level, label, withDot = true, className }) {
  const key = String(level ?? "").toLowerCase();
  const text = label ?? PRIORITY_LABELS[key] ?? "Unrated";
  const style = STYLES[key] ?? NEUTRAL;

  return (
    <span
      className={cn(
        "ui-priority inline-flex items-center gap-1.5 whitespace-nowrap rounded-chip border px-1.5 py-0.5 text-[11px] font-medium leading-4",
        style.badge,
        className,
      )}
    >
      {withDot ? (
        <span
          aria-hidden="true"
          className={cn("size-1.5 shrink-0 rounded-full", style.dot)}
        />
      ) : null}
      {text}
    </span>
  );
}
