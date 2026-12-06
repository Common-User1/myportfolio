/** Splits a hero tagline around the phrase to emphasize. With no (or an unknown) phrase, nothing is emphasized. */
export function splitTagline(tagline: string, highlight?: string): { before: string; highlight: string; after: string } {
  if (!highlight) return { before: tagline, highlight: "", after: "" };
  const i = tagline.indexOf(highlight);
  if (i < 0) return { before: tagline, highlight: "", after: "" };
  return { before: tagline.slice(0, i), highlight, after: tagline.slice(i + highlight.length) };
}
