/** A technology label. Non-interactive; a plain list so assistive tech reads it as a list. */
export function TagList({ items, label, max }: { items: readonly string[]; label: string; max?: number }) {
  const shown = max ? items.slice(0, max) : items;
  const hidden = max ? items.length - shown.length : 0;
  return (
    <ul className="tags" aria-label={label}>
      {shown.map((t) => (
        <li key={t} className="tag">
          {t}
        </li>
      ))}
      {hidden > 0 && (
        <li className="tag">
          <span aria-hidden="true">+{hidden}</span>
          <span className="sr-only">{`and ${hidden} more: ${items.slice(max).join(", ")}`}</span>
        </li>
      )}
    </ul>
  );
}
