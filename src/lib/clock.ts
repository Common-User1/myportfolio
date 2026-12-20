/** Time helpers for the live clock. Pure functions over `Date` and IANA zone names. */

export function formatTime(date: Date, timeZone?: string): string {
  return new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", second: "2-digit", hour12: true, ...(timeZone ? { timeZone } : {}) }).format(date);
}

export function formatDate(date: Date, timeZone?: string): string {
  return new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", ...(timeZone ? { timeZone } : {}) }).format(date);
}

/** Minutes east of UTC for a zone at a moment in time ("GMT+08:00" -> 480). Daylight saving is handled by the zone data. */
export function zoneOffsetMinutes(date: Date, timeZone: string): number {
  const part = new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "longOffset" })
    .formatToParts(date)
    .find((p) => p.type === "timeZoneName")?.value;
  const m = part?.match(/GMT([+-])(\d{1,2})(?::(\d{2}))?/);
  if (!m) return 0;
  const minutes = Number(m[2]) * 60 + Number(m[3] ?? 0);
  return m[1] === "-" ? -minutes : minutes;
}

/** "UTC+8", "UTC-5", "UTC+5:30" */
export function utcLabel(offsetMinutes: number): string {
  const sign = offsetMinutes < 0 ? "-" : "+";
  const abs = Math.abs(offsetMinutes);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  return `UTC${sign}${h}${m ? `:${String(m).padStart(2, "0")}` : ""}`;
}

/** How the owner's time compares with the visitor's: "8 hours ahead of you", "same time as you". */
export function describeDifference(ownerOffsetMinutes: number, visitorOffsetMinutes: number): string {
  const diff = ownerOffsetMinutes - visitorOffsetMinutes;
  if (diff === 0) return "Same time as you";
  const hours = Math.abs(diff) / 60;
  const text = Number.isInteger(hours) ? String(hours) : String(Number(hours.toFixed(2)));
  return `${text} ${hours === 1 ? "hour" : "hours"} ${diff > 0 ? "ahead of" : "behind"} you`;
}
