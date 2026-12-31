import type { Lang } from "./i18n";

/** Thai uses the Buddhist Era (พ.ศ.), English the Gregorian calendar. */
export function formatDate(value: number | Date, lang: Lang): string {
  const date = new Date(value);
  if (lang === "en") {
    return date.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
  }
  const dayMonth = date.toLocaleDateString("th-TH", { month: "long", day: "numeric" });
  return `${dayMonth} พ.ศ. ${date.getFullYear() + 543}`;
}

/** Parses the `YYYY-MM-DD` form value as a local date. */
export function parseDay(value: string): Date | undefined {
  const [year, month, day] = value.split("-").map(Number);
  return year && month && day ? new Date(year, month - 1, day) : undefined;
}
