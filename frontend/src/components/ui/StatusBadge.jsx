import { cn } from "@/lib/cn";

const TONES = {
  neutral: { badge: "border-line text-ink-muted", dot: "bg-ink-subtle" },
  accent: { badge: "border-accent/30 text-accent-strong", dot: "bg-accent" },
  critical: { badge: "border-critical-line text-critical", dot: "bg-critical" },
  high: { badge: "border-high-line text-high", dot: "bg-high" },
  medium: { badge: "border-medium-line text-medium", dot: "bg-medium" },
  low: { badge: "border-low-line text-low", dot: "bg-low" },
};

/**
 * Status label with an explicit text value, a tone dot and a semantic tone.
 * Use neutral for Draft / Not started, accent for In progress / Approved in demo,
 * critical for Blocked / Overdue, high for Due today, low for Done.
 */
export function StatusBadge({ label, tone = "neutral", className }) {
  const style = TONES[tone] ?? TONES.neutral;

  return (
    <span
      className={cn(
        "ui-status inline-flex items-center gap-1.5 whitespace-nowrap rounded-chip border px-1.5 py-0.5 text-[11px] font-medium leading-4",
        style.badge,
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn("size-1.5 shrink-0 rounded-full", style.dot)}
      />
      {label}
    </span>
  );
}
