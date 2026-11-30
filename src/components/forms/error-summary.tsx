import type { Ref } from "react";

export type SummaryItem = { id: string; message: string };

/**
 * Appears at the top of the form after a failed submit and takes focus. Each item links
 * to its field; inline errors remain beside the fields as well.
 */
export function ErrorSummary({ items, headingRef }: { items: SummaryItem[]; headingRef: Ref<HTMLDivElement> }) {
  return (
    <div ref={headingRef} className="notice notice-error" tabIndex={-1} role="alert">
      <h2>There is a problem</h2>
      <ul className="error-list">
        {items.map((item) => (
          <li key={item.id}>
            <a
              className="link"
              href={`#${item.id}`}
              onClick={(e) => {
                e.preventDefault();
                document.getElementById(item.id)?.focus();
              }}
            >
              {item.message}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
