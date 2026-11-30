import { ok } from "@/domain/shared/result";
import type { Mailer } from "../../application/ports/mailer";

/** Development/CI fake: prints the message instead of sending it. Forbidden in staging/production. */
export function createConsoleMailer(): Mailer {
  return {
    async send(message) {
      console.log(`[console-mailer] ${message.subject}\n${message.text}`);
      return ok(undefined);
    },
  };
}
