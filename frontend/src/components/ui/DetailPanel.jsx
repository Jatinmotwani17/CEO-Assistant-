import { cn } from "@/lib/cn";

/**
 * Main record panel (mail thread, meeting briefing, task detail, competitor
 * update). The header is a graphite "shift docket" with the ember datum mark;
 * the body stays on warm paper.
 */
export function DetailPanel({
  eyebrow,
  title,
  badges,
  actions,
  children,
  footer,
  tone = "docket",
  className,
  bodyClassName,
}) {
  const isPaper = tone === "paper";

  return (
    <section
      className={cn(
        "overflow-hidden rounded-panel border border-line bg-surface",
        className,
      )}
    >
      <header
        className={cn(
          "px-4 py-5 md:px-6 md:py-6",
          isPaper ? "bg-surface text-ink" : "docket-header bg-sidebar text-sidebar-ink",
        )}
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            {eyebrow ? (
              <p
                className={cn(
                  "flex items-center gap-2 font-mono text-[11px] leading-4",
                  isPaper ? "text-ink-subtle" : "text-sidebar-muted",
                )}
              >
                <span
                  className={cn("datum-mark", !isPaper && "on-dark")}
                  aria-hidden="true"
                />
                <span>{eyebrow}</span>
              </p>
            ) : null}
            <h2
              className={cn(
                "mt-2 break-words text-title-sm md:text-title",
                isPaper ? "text-ink" : "text-sidebar-ink",
              )}
            >
              {title}
            </h2>
            {badges ? (
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                {badges}
              </div>
            ) : null}
          </div>
          {actions ? (
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {actions}
            </div>
          ) : null}
        </div>
      </header>

      <div
        className={cn(
          "border-t border-line px-4 py-4 md:px-6 md:py-5",
          bodyClassName,
        )}
      >
        {children}
      </div>

      {footer ? (
        <footer className="border-t border-line bg-surface-muted/40 px-4 py-3 text-secondary text-ink-muted md:px-6">
          {footer}
        </footer>
      ) : null}
    </section>
  );
}

/** Small sub-section inside a DetailPanel or SectionCard. */
export function DetailSection({ title, action, children, className }) {
  return (
    <section className={cn("space-y-2.5", className)}>
      {title || action ? (
        <div className="flex items-center justify-between gap-3">
          {title ? (
            <h3 className="text-subheading text-ink">{title}</h3>
          ) : (
            <span />
          )}
          {action ? (
            <div className="flex items-center gap-2">{action}</div>
          ) : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}
