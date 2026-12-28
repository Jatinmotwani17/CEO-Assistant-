"use client";

import Link from "next/link";
import { useSourceLink } from "./SourceLinkContext";
import { inferSourceType } from "@/lib/sources";
import { cn } from "@/lib/cn";

/**
 * Monospace source reference. The ID stays visible exactly as it appears in
 * the dataset (E045, M7, C027, WA:dm_sunita, S019).
 *
 * Click target priority: explicit href / onClick, then the workspace
 * SourceLink resolver, otherwise a plain non-interactive chip.
 * Pass interactive={false} when nesting the chip inside another link or button.
 */
export function SourceChip({
  id,
  type,
  href,
  onClick,
  sample = false,
  interactive = true,
  className,
  title,
}) {
  const resolve = useSourceLink();
  const isSample = sample || type === "sample" || /^sample$/i.test(String(id));
  const resolvedType = isSample ? "sample" : (type ?? inferSourceType(id));

  let action = null;
  if (interactive && !isSample) {
    if (href || onClick) {
      action = { href, onClick };
    } else if (typeof resolve === "function") {
      action = resolve(id) ?? null;
    }
  }

  const classes = cn(
    "source-chip inline-flex max-w-full items-center rounded-chip border px-1.5 py-0.5 align-baseline font-mono text-[11px] font-medium leading-4 tabular-nums transition-colors duration-150",
    isSample
      ? "source-chip--sample border-dashed border-accent/55 text-accent-strong"
      : "border-line bg-transparent text-ink-muted",
    action && !isSample
      ? "hover:border-line-strong hover:bg-surface-muted hover:text-ink"
      : "",
    className,
  );

  const content = <span>{id}</span>;

  if (action?.href) {
    return (
      <Link
        href={action.href}
        className={classes}
        title={title ?? `Open source ${id}`}
      >
        {content}
      </Link>
    );
  }

  if (action?.onClick) {
    return (
      <button
        type="button"
        onClick={action.onClick}
        className={classes}
        title={title ?? `Open source ${id}`}
      >
        {content}
      </button>
    );
  }

  return (
    <span
      className={classes}
      title={title ?? (isSample ? "Sample data" : `${resolvedType} source ${id}`)}
    >
      {content}
    </span>
  );
}
