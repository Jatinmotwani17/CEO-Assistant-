import { cn } from "@/lib/cn";

function SkeletonBlock({ className }) {
  return (
    <div
      className={cn(
        "animate-pulse rounded-control bg-surface-muted motion-reduce:animate-none",
        className,
      )}
    />
  );
}

function SkeletonCard() {
  return (
    <div className="rounded-card border border-line bg-surface p-5">
      <SkeletonBlock className="h-3 w-24" />
      <SkeletonBlock className="mt-4 h-8 w-16" />
      <SkeletonBlock className="mt-3 h-3 w-36" />
    </div>
  );
}

/**
 * Skeleton placeholders shaped like the content they replace.
 * Variants: page | cards | list | detail | panel.
 * Screen readers get a polite "Loading…" status; animation respects
 * prefers-reduced-motion.
 */
export function LoadingState({
  variant = "page",
  rows = 4,
  label = "Loading…",
  className,
}) {
  const resolvedVariant = ["page", "cards", "list", "detail", "panel"].includes(
    variant,
  )
    ? variant
    : "page";
  const rowCount = Math.min(Math.max(Number(rows) || 4, 1), 10);

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn("w-full", className)}
    >
      <span className="sr-only">{label}</span>

      <div aria-hidden="true">
        {resolvedVariant === "cards" ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <SkeletonCard key={index} />
            ))}
          </div>
        ) : null}

        {resolvedVariant === "list" ? (
          <div className="overflow-hidden rounded-card border border-line bg-surface">
            {Array.from({ length: rowCount }).map((_, index) => (
              <div
                key={index}
                className="flex items-center gap-3 border-b border-line px-4 py-3 last:border-b-0"
              >
                <SkeletonBlock className="size-8 shrink-0 rounded-control" />
                <div className="min-w-0 flex-1">
                  <SkeletonBlock className="h-3.5 w-2/3" />
                  <SkeletonBlock className="mt-2 h-3 w-1/3" />
                </div>
                <SkeletonBlock className="h-5 w-16 rounded-chip" />
              </div>
            ))}
          </div>
        ) : null}

        {resolvedVariant === "detail" ? (
          <div className="overflow-hidden rounded-card border border-line bg-surface">
            <div className="px-5 py-5 md:px-6">
              <SkeletonBlock className="h-3 w-20" />
              <SkeletonBlock className="mt-3 h-6 w-3/4" />
              <div className="mt-3 flex gap-2">
                <SkeletonBlock className="h-5 w-16 rounded-chip" />
                <SkeletonBlock className="h-5 w-20 rounded-chip" />
                <SkeletonBlock className="h-5 w-14 rounded-chip" />
              </div>
            </div>
            <div className="space-y-3 border-t border-line px-5 py-5 md:px-6">
              <SkeletonBlock className="h-3.5 w-full" />
              <SkeletonBlock className="h-3.5 w-11/12" />
              <SkeletonBlock className="h-3.5 w-4/5" />
              <div className="grid gap-3 pt-2 sm:grid-cols-2">
                <SkeletonBlock className="h-24" />
                <SkeletonBlock className="h-24" />
              </div>
            </div>
          </div>
        ) : null}

        {resolvedVariant === "panel" ? (
          <div className="space-y-3">
            <div>
              <SkeletonBlock className="h-3 w-16" />
              <SkeletonBlock className="mt-2 h-5 w-24" />
            </div>
            {Array.from({ length: Math.min(rowCount, 5) }).map((_, index) => (
              <div
                key={index}
                className="rounded-card border border-line bg-surface p-3"
              >
                <SkeletonBlock className="h-3 w-20" />
                <SkeletonBlock className="mt-3 h-3.5 w-full" />
                <SkeletonBlock className="mt-2 h-3.5 w-2/3" />
              </div>
            ))}
          </div>
        ) : null}

        {resolvedVariant === "page" ? (
          <div className="space-y-6">
            <div>
              <SkeletonBlock className="h-3 w-24" />
              <SkeletonBlock className="mt-3 h-7 w-64" />
              <SkeletonBlock className="mt-2 h-3.5 w-full max-w-xl" />
            </div>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {Array.from({ length: 4 }).map((_, index) => (
                <SkeletonCard key={index} />
              ))}
            </div>
            <div className="grid gap-6 xl:grid-cols-2">
              <SkeletonBlock className="h-64 rounded-card" />
              <SkeletonBlock className="h-64 rounded-card" />
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
