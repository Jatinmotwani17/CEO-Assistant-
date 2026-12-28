import Link from "next/link";
import { cn } from "@/lib/cn";

/**
 * Accessible list primitive used for mail rows, tasks and related items.
 * - items: array of records
 * - renderItem(item, { index }): returns the row content (usually DataListRow)
 * - empty: optional node rendered when there are no items
 */
export function DataList({
  items = [],
  getKey = (item) => item.id,
  renderItem,
  empty = null,
  className,
  ariaLabel,
}) {
  if (!items.length) return empty;

  return (
    <ul
      role="list"
      aria-label={ariaLabel}
      className={cn("divide-y divide-line", className)}
    >
      {items.map((item, index) => (
        <li key={getKey(item, index)}>
          {renderItem(item, { index })}
        </li>
      ))}
    </ul>
  );
}

/**
 * Standard row layout: leading visual, title, description, meta and trailing.
 * Renders a Link when `href` is set, a button when `onClick` is set, otherwise
 * a plain div. Do not place interactive children (links/buttons) inside a row
 * that is itself a link; pass interactive={false} to nested SourceChips.
 */
export function DataListRow({
  href,
  onClick,
  selected = false,
  leading,
  title,
  description,
  meta,
  trailing,
  density = "comfortable",
  className,
}) {
  const isInteractive = Boolean(href || onClick);

  const classes = cn(
    "group relative block w-full px-3 text-left transition-colors duration-150",
    density === "compact" ? "py-2.5" : "py-3",
    isInteractive && "hover:bg-surface-muted/60",
    selected &&
      "bg-surface-muted/70 hover:bg-surface-muted/70 before:absolute before:inset-y-2 before:left-0 before:w-[2px] before:bg-accent before:content-['']",
    className,
  );

  const content = (
    <span className="flex w-full items-start gap-3">
      {leading ? (
        <span className="mt-0.5 shrink-0">{leading}</span>
      ) : null}
      <span className="min-w-0 flex-1">
        <span className="block text-body font-medium text-ink">{title}</span>
        {description ? (
          <span className="mt-0.5 block text-secondary text-ink-muted">
            {description}
          </span>
        ) : null}
        {meta ? (
          <span className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-meta text-ink-subtle">
            {meta}
          </span>
        ) : null}
      </span>
      {trailing ? (
        <span className="flex shrink-0 items-center gap-1.5">{trailing}</span>
      ) : null}
    </span>
  );

  if (href) {
    return (
      <Link
        href={href}
        className={classes}
        aria-current={selected ? "true" : undefined}
      >
        {content}
      </Link>
    );
  }

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={classes}
        aria-current={selected ? "true" : undefined}
      >
        {content}
      </button>
    );
  }

  return (
    <div className={classes} aria-current={selected ? "true" : undefined}>
      {content}
    </div>
  );
}
