import { SourceChip } from "./SourceChip";
import { cn } from "@/lib/cn";

/**
 * One statement that must carry its evidence.
 * Renders the statement text followed by its source chips. If no source IDs
 * are supplied, a visible "Sample" chip is rendered instead, so an AI claim can
 * never appear without a source or a Sample label.
 */
export function CitedText({
  text,
  sourceIds = [],
  children,
  className,
  sampleLabel = "Sample",
  sourceInteractive = true,
}) {
  const hasSources = Array.isArray(sourceIds) && sourceIds.length > 0;

  return (
    <span className={cn(className)}>
      {children ?? text}
      {hasSources ? (
        <span className="ml-1 inline-flex flex-wrap items-center gap-1 align-middle">
          {sourceIds.map((sourceId) => (
            <SourceChip
              key={sourceId}
              id={sourceId}
              interactive={sourceInteractive}
            />
          ))}
        </span>
      ) : (
        <span className="ml-1 inline-flex align-middle">
          <SourceChip
            id={sampleLabel}
            type="sample"
            sample
            interactive={false}
          />
        </span>
      )}
    </span>
  );
}
