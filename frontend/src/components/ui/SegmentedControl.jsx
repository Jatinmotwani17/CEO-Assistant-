"use client";

import { cn } from "@/lib/cn";

/**
 * Toggle-style segmented control for switching a view or filter.
 * Counts are optional and must come from data selectors, not typed in by hand.
 */
export function SegmentedControl({
  options = [],
  value,
  onChange,
  ariaLabel = "View",
  className,
}) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={cn(
        "inline-flex flex-wrap items-center gap-0.5 rounded-control border border-line bg-surface-muted/60 p-0.5",
        className,
      )}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange?.(option.value)}
            className={cn(
              "inline-flex h-11 items-center gap-1.5 whitespace-nowrap rounded-[6px] px-3 text-secondary font-medium transition-colors duration-150 lg:h-8",
              active
                ? "bg-surface text-ink shadow-[0_1px_2px_rgba(29,27,24,0.06)]"
                : "text-ink-muted hover:text-ink",
            )}
          >
            {option.label}
            {typeof option.count === "number" ? (
              <span
                className={cn(
                  "font-mono text-[11px] leading-4 tabular-nums",
                  active ? "text-ink-muted" : "text-ink-subtle",
                )}
              >
                {option.count}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
