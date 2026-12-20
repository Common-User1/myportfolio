"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/**
 * Fades marked sections in as they scroll into view. Content is only hidden by CSS when the page
 * has JavaScript and the visitor has not asked for less motion, and a CSS fail-safe reveals
 * anything that was never observed, so nothing can stay invisible.
 */
export function ScrollReveal() {
  const pathname = usePathname();
  useEffect(() => {
    const targets = document.querySelectorAll<HTMLElement>("[data-reveal]:not(.is-visible)");
    if (!("IntersectionObserver" in window)) {
      targets.forEach((el) => el.classList.add("is-visible"));
      return;
    }
    // threshold 0: a section taller than the screen can never reach a high visible ratio
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            io.unobserve(entry.target);
          }
        }
      },
      { threshold: 0, rootMargin: "0px 0px -8% 0px" },
    );
    targets.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [pathname]);
  return null;
}
