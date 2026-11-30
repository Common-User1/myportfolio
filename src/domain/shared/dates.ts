import { z } from "zod";

/**
 * YAML parses an unquoted `2026-01-10` as a Date object. Normalize it back to the
 * ISO calendar string so content authors do not have to remember to quote dates.
 */
export const isoDate = z.preprocess(
  (value) => (value instanceof Date ? value.toISOString().slice(0, 10) : value),
  z.iso.date(),
);
