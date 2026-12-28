/**
 * Second guard only.
 *
 * The first guard is curation: family, private, wage and medical content is
 * never copied into src/data, and services only load curated business records.
 * This module exists so a record with a missing or unknown access value is
 * refused at render time instead of leaking into a view.
 */
export const ACCESS_LEVELS = Object.freeze(["business", "ceo-only"]);

export function isKnownAccess(value) {
  return value === "business" || value === "ceo-only";
}

export function canView(record, context = {}) {
  const access = record?.access ?? "business";
  if (!isKnownAccess(access)) return false;
  if (access === "ceo-only") return context?.role === "ceo";
  return true;
}

export function filterVisible(records = [], context = {}) {
  if (!Array.isArray(records)) return [];
  return records.filter((record) => canView(record, context));
}

export function isCeoOnly(record) {
  return record?.access === "ceo-only";
}
