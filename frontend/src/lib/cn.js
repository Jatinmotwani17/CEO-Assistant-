/**
 * Joins truthy class names. Kept tiny on purpose: no class-merging library.
 */
export function cn(...parts) {
  return parts.flat(Infinity).filter(Boolean).join(" ");
}
