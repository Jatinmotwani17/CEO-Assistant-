import { formatCount } from "@/lib/format";
import { cn } from "@/lib/cn";

/**
 * Compact metric cell. `value` should be computed by the caller (always from
 * data selectors); numeric values are formatted with Indian digit grouping.
 * Rendered inside a hairline ledger strip on the Dashboard.
 */
export function StatCard({ label, value, helper, className }) {
  const displayValue =
    typeof value === "number" ? formatCount(value) : String(value ?? "—");
  const isLongDate = String(displayValue).length > 10;

  return (
    <div className={cn("min-w-0 bg-surface px-3 py-3 md:px-5 md:py-4", className)}>
      <p className="text-[11px] leading-4 text-ink-muted md:text-meta">{label}</p>
      <p
        className={cn(
          "mt-1 break-words text-ink tabular-nums md:mt-2",
          isLongDate
            ? "text-[1.125rem] leading-6 md:text-[1.375rem] md:leading-7"
            : "text-[1.25rem] leading-7 md:text-metric",
        )}
      >
        {displayValue}
      </p>
      {helper ? (
        <p className="mt-0.5 text-[10px] leading-4 text-ink-subtle md:mt-1 md:text-meta">
          {helper}
        </p>
      ) : null}
    </div>
  );
}
