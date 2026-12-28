import { cn } from "@/lib/cn";

/**
 * The single <h1> for a screen: optional context eyebrow, title, supporting
 * copy and actions. The ember datum mark is the product's signature detail.
 */
export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  className,
}) {
  return (
    <header
      className={cn(
        "flex flex-col gap-4 md:flex-row md:items-start md:justify-between",
        className,
      )}
    >
      <div className="min-w-0">
        {eyebrow ? (
          <p className="mb-2 flex items-center gap-2 font-mono text-[11px] leading-4 text-ink-subtle">
            <span className="datum-mark" aria-hidden="true" />
            <span>{eyebrow}</span>
          </p>
        ) : null}
        <h1 className="text-title-sm text-ink md:text-title">{title}</h1>
        {description ? (
          <div className="mt-1.5 max-w-2xl text-body text-ink-muted">
            {description}
          </div>
        ) : null}
      </div>
      {actions ? (
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {actions}
        </div>
      ) : null}
    </header>
  );
}
