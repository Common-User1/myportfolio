const monthYear = new Intl.DateTimeFormat("en", { month: "long", year: "numeric", timeZone: "UTC" });

/** "2026-01-10" -> "January 2026". Calendar dates are zone-free, so format in UTC. */
export function formatMonthYear(iso: string): string {
  return monthYear.format(new Date(`${iso}T00:00:00Z`));
}

export function formatPeriod(start: string, end?: string): string {
  return `${formatMonthYear(start)} to ${end ? formatMonthYear(end) : "Present"}`;
}
