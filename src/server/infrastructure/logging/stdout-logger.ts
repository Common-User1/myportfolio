import type { LogFields, Logger } from "../../application/ports/logger";

export type LogLevel = "debug" | "info" | "warn" | "error";
const order: Record<LogLevel, number> = { debug: 10, info: 20, warn: 30, error: 40 };

/** Structured JSON to stdout (Twelve-Factor XI). Callers must not pass personal data. */
export function createStdoutLogger(level: LogLevel): Logger {
  const emit = (lvl: LogLevel, event: string, fields?: LogFields) => {
    if (order[lvl] < order[level]) return;
    const line = JSON.stringify({ t: new Date().toISOString(), level: lvl, event, ...fields });
    (lvl === "error" || lvl === "warn" ? console.error : console.log)(line);
  };
  return {
    debug: (e, f) => emit("debug", e, f),
    info: (e, f) => emit("info", e, f),
    warn: (e, f) => emit("warn", e, f),
    error: (e, f) => emit("error", e, f),
  };
}
