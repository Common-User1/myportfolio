import type { ReactNode } from "react";

/** Never leave blank space: say what is missing and offer a next step. */
export function EmptyState({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="notice stack">
      <h2>{title}</h2>
      <div className="stack">{children}</div>
    </div>
  );
}
