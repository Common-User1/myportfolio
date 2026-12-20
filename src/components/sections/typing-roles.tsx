"use client";

import { useEffect, useState } from "react";
import { initialTypingState, nextTyping, visibleText, waitBefore, type TypingState } from "@/lib/typing";
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion";

/**
 * Types the roles out one after another. The server renders the first role, so the line is
 * meaningful without JavaScript. Screen readers get all roles once as plain text (the animated
 * copy is hidden from them), and visitors who ask for less motion see the roles as static text.
 */
export function TypingRoles({ roles }: { roles: string[] }) {
  const reduced = usePrefersReducedMotion();
  const key = roles.join("\u0000");
  const animate = !reduced && roles.length > 1;
  const [state, setState] = useState<TypingState>(() => initialTypingState(roles));

  useEffect(() => {
    if (!animate) return;
    const list = key.split("\u0000");
    let current = initialTypingState(list);
    let id: ReturnType<typeof setTimeout>;
    const tick = () => {
      current = nextTyping(current, list);
      setState(current);
      id = setTimeout(tick, waitBefore(current));
    };
    id = setTimeout(tick, waitBefore(current));
    return () => clearTimeout(id);
  }, [animate, key]);

  const text = animate ? visibleText(state, roles) : roles.length > 1 ? roles.join(", ") : (roles[0] ?? "");
  return (
    <p className="typed">
      <span className="typed-prompt" aria-hidden="true">
        &gt;
      </span>
      <span className="sr-only">{roles.join(", ")}</span>
      <span className="typed-text" aria-hidden="true">
        {text}
      </span>
      {animate && <span className="typed-caret" aria-hidden="true" />}
    </p>
  );
}
