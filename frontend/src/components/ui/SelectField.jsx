"use client";

import { useId } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";

/**
 * Labelled native select. Options: [{ value, label }].
 * `onChange` receives the native change event so screens can read
 * event.target.value directly.
 */
export function SelectField({
  label,
  id,
  value,
  onChange,
  options = [],
  className,
  selectClassName,
  hideLabel = false,
}) {
  const generatedId = useId();
  const selectId = id ?? generatedId;

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label
        htmlFor={selectId}
        className={cn(
          "text-meta font-medium text-ink-muted",
          hideLabel && "sr-only",
        )}
      >
        {label}
      </label>
      <div className="relative">
        <select
          id={selectId}
          value={value}
          onChange={onChange}
          className={cn(
            "h-11 w-full appearance-none rounded-control border border-line bg-surface pl-3 pr-9 text-body text-ink transition-colors duration-150 hover:border-line-strong focus:border-accent lg:h-10",
            selectClassName,
          )}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown
          size={16}
          aria-hidden="true"
          className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-ink-subtle"
        />
      </div>
    </div>
  );
}
