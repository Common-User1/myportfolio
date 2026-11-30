"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

/**
 * On client-side navigation, move focus to the new page's H1 and announce the title,
 * so keyboard and screen reader users land at the top of the new content.
 * (Writes to the DOM directly rather than through state: nothing here needs rendering.)
 */
export function RouteFocus() {
  const pathname = usePathname();
  const first = useRef(true);
  const live = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const frame = requestAnimationFrame(() => {
      const h1 = document.querySelector<HTMLElement>("main h1");
      if (h1) {
        h1.setAttribute("tabindex", "-1");
        h1.focus({ preventScroll: true });
      }
      if (live.current) live.current.textContent = document.title;
    });
    return () => cancelAnimationFrame(frame);
  }, [pathname]);

  return <p ref={live} className="sr-only" role="status" aria-live="polite" />;
}
