const COUNT_FORMAT = new Intl.NumberFormat("en-IN");

export function formatCount(value) {
  if (typeof value !== "number" || Number.isNaN(value)) return String(value ?? "");
  return COUNT_FORMAT.format(value);
}

export function getInitials(name = "") {
  const words = String(name)
    .trim()
    .split(/\s+/)
    .filter((word) => !word.endsWith(".")); // skip titles such as "Dr."
  if (words.length === 0) return "";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
}

export function pluralize(count, singular, plural = `${singular}s`) {
  return count === 1 ? singular : plural;
}
