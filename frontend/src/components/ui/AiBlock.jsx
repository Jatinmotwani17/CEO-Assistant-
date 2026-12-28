import { cn } from "@/lib/cn";

/**
 * Warm-paper notation container for hand-written sample AI output.
 * The label is fixed and visible: "Sample AI output", "Sample AI briefing" or
 * "Sample AI analysis". Statements inside should use CitedText.
 */
export function AiBlock({
  label = "Sample AI output",
  children,
  footer,
  className,
  bodyClassName,
}) {
  return (
    <section
      aria-label={label}
      className={cn(
        "rounded-card border border-line bg-surface-muted/40 px-4 py-4",
        className,
      )}
    >
      <div className="mb-3 flex items-center gap-2">
        <span className="datum-mark" aria-hidden="true" />
        <span className="font-mono text-[11px] font-medium leading-4 text-ink-muted">
          {label}
        </span>
      </div>
      <div className={cn("space-y-2.5 text-body text-ink", bodyClassName)}>
        {children}
      </div>
      {footer ? (
        <div className="mt-3 border-t border-line pt-3">{footer}</div>
      ) : null}
    </section>
  );
}
