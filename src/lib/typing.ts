/**
 * The hero's typing loop as a tiny pure state machine, so the timing and the order are testable
 * without a browser. The first role starts fully typed (it is what the server renders).
 */
export type TypingState = { roleIndex: number; chars: number; phase: "typing" | "holding" | "deleting" };

export const TIMING = { type: 70, erase: 35, hold: 1800, pause: 350 } as const;

export function initialTypingState(roles: readonly string[]): TypingState {
  return { roleIndex: 0, chars: roles[0]?.length ?? 0, phase: "holding" };
}

export function nextTyping(state: TypingState, roles: readonly string[]): TypingState {
  const length = roles[state.roleIndex]?.length ?? 0;
  switch (state.phase) {
    case "typing":
      return state.chars + 1 >= length ? { ...state, chars: length, phase: "holding" } : { ...state, chars: state.chars + 1 };
    case "holding":
      return { ...state, phase: "deleting" };
    case "deleting":
      return state.chars - 1 <= 0
        ? { roleIndex: (state.roleIndex + 1) % roles.length, chars: 0, phase: "typing" }
        : { ...state, chars: state.chars - 1 };
  }
}

/** How long to wait before applying the next step from this state. */
export function waitBefore(state: TypingState): number {
  switch (state.phase) {
    case "typing":
      return state.chars === 0 ? TIMING.pause : TIMING.type;
    case "holding":
      return TIMING.hold;
    case "deleting":
      return TIMING.erase;
  }
}

export function visibleText(state: TypingState, roles: readonly string[]): string {
  return (roles[state.roleIndex] ?? "").slice(0, state.chars);
}
