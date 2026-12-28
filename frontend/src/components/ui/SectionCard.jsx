import { cn } from "@/lib/cn";

/**
 * Quiet paper sheet with an optional heading row. `count` is expected to be
 * computed by the caller from data; it renders as a quiet mono figure next to
 * the title, never as a pill.
 */
export function SectionCard({
  title,
  description,
  count,
  action,
  children,
  className,
  bodyClassName,
  headingLevel = "h2",
  padded = true,
}) {
  const Heading = headingLevel === "h3" ? "h3" : "h2";
  const hasHeader = Boolean(title || action);
  const hasCount = typeof count === "number" && !Number.isNaN(count);
  const countLabel = count === 1 ? "1 item" : `${count} items`;

  return (
    <section
      className={cn(
        "overflow-hidden rounded-card border border-line bg-surface",
        className,
      )}
    >
      {hasHeader ? (
        <header className="flex items-start justify-between gap-3 px-4 py-4 md:px-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              {title ? (
                <Heading
                  className={cn(
                    "text-ink",
                    headingLevel === "h3"
                      ? "text-subheading"
                      : "text-heading",
                  )}
                >
                  {title}
                </Heading>
              ) : null}
              {hasCount ? (
                <span
                  className="font-mono text-meta text-ink-subtle tabular-nums"
                  aria-label={countLabel}
                >
                  {count}
                </span>
              ) : null}
            </div>
            {description ? (
              <p className="mt-1.5 max-w-3xl text-secondary text-ink-muted">
                {description}
              </p>
            ) : null}
          </div>
          {action ? (
            <div className="flex shrink-0 items-center gap-2">{action}</div>
          ) : null}
        </header>
      ) : null}

      <div
        className={cn(
          hasHeader && "border-t border-line",
          padded && "px-4 py-4 md:px-5",
          bodyClassName,
        )}
      >
        {children}
      </div>
    </section>
  );
}
