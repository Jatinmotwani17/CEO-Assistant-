import { CircleAlert, RefreshCw } from "lucide-react";
import { Button } from "./Button";
import { cn } from "@/lib/cn";

/**
 * Error state for a failed load or invalid record. Uses role="alert" and
 * offers an optional retry action.
 */
export function ErrorState({
  title = "Something went wrong",
  description = "We could not load this view. Try again in a moment.",
  onRetry,
  retryLabel = "Try again",
  className,
}) {
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-center justify-center rounded-card border border-critical-line/70 bg-surface px-6 py-8 text-center",
        className,
      )}
    >
      <CircleAlert
        size={18}
        aria-hidden="true"
        className="text-critical"
      />
      <p className="mt-3 text-subheading text-ink">{title}</p>
      <p className="mt-1 max-w-md text-secondary text-ink-muted">
        {description}
      </p>
      {onRetry ? (
        <Button
          variant="secondary"
          icon={RefreshCw}
          onClick={onRetry}
          className="mt-4"
        >
          {retryLabel}
        </Button>
      ) : null}
    </div>
  );
}
