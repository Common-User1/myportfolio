/** Fields must never contain personal data (names, emails, message text, tokens, IPs). */
export type LogFields = Record<string, string | number | boolean>;

export interface Logger {
  debug(event: string, fields?: LogFields): void;
  info(event: string, fields?: LogFields): void;
  warn(event: string, fields?: LogFields): void;
  error(event: string, fields?: LogFields): void;
}
