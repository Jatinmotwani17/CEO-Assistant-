import { TriangleAlert } from "lucide-react";
import { SourceChip } from "./SourceChip";
import { cn } from "@/lib/cn";

/**
 * Quiet advisory for terms mismatches and attention-grabbing caveats.
 * Pass a short title and sentence; source IDs render as mono references below.
 */
export function WarningNote({
  title,
  children,
  sourceIds = [],
  className,
}) {
  return (
    <div
      role="note"
      className={cn(
        "flex items-start gap-2.5 border-l-2 border-medium-line py-0.5 pl-3 text-ink",
        className,
      )}
    >
      <TriangleAlert
        size={16}
        aria-hidden="true"
        className="mt-0.5 shrink-0 text-medium"
      />
      <div className="min-w-0 text-secondary text-ink">
        {title ? <p className="font-medium text-ink">{title}</p> : null}
        <div className={cn(title && "mt-0.5")}>{children}</div>
        {sourceIds.length > 0 ? (
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            {sourceIds.map((sourceId) => (
              <SourceChip key={sourceId} id={sourceId} />
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
