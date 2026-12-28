import { cn } from "@/lib/cn";

/**
 * Marks a record as visible only in the CEO workspace.
 * The text label is always present; the stamp treatment only reinforces it.
 */
export function CeoOnlyBadge({ className }) {
  return (
    <span
      title="Visible only in the CEO workspace"
      className={cn(
        "ui-ceo inline-flex items-center whitespace-nowrap rounded-chip border border-ink/25 px-1.5 py-0.5 font-mono text-[10px] font-medium leading-4 text-ink",
        className,
      )}
    >
      CEO only
    </span>
  );
}
