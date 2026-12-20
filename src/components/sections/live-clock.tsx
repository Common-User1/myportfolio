"use client";

import { useEffect, useState } from "react";
import { describeDifference, formatDate, formatTime, utcLabel, zoneOffsetMinutes } from "@/lib/clock";

/**
 * The owner's current time, with the offset from the visitor's own time so a recruiter abroad
 * can see at a glance when a call would work. Rendered after mount only (the server cannot know
 * the time or the visitor's zone). The ticking digits are hidden from screen readers so nothing
 * is announced every second; the place, offset, and difference are plain text that stays still.
 */
export function LiveClock({ timeZone, place, showDate = true }: { timeZone: string; place: string; showDate?: boolean }) {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    const first = setTimeout(() => setNow(new Date()), 0);
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, []);

  const owner = now ? zoneOffsetMinutes(now, timeZone) : null;
  const visitor = now ? -now.getTimezoneOffset() : null;

  return (
    <div className="clock">
      <p className="clock-time" aria-hidden="true">
        {now ? formatTime(now, timeZone) : "--:--:-- --"}
      </p>
      {showDate && (
        <p className="clock-date" aria-hidden="true">
          {now ? formatDate(now, timeZone) : "\u00A0"}
        </p>
      )}
      <p className="clock-where">
        {place}
        {owner !== null && visitor !== null ? `, ${utcLabel(owner)}. ${describeDifference(owner, visitor)}` : ""}
      </p>
    </div>
  );
}
