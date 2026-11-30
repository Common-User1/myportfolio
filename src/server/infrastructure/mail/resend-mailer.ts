import "server-only";
import { err, ok } from "@/domain/shared/result";
import type { Mailer } from "../../application/ports/mailer";

export type ResendConfig = { apiKey: string; from: string; to: string; timeoutMs?: number };

/** Sends through Resend's REST API with a send-only key. Provider details never leave this file. */
export function createResendMailer({ apiKey, from, to, timeoutMs = 5000 }: ResendConfig): Mailer {
  return {
    async send(message) {
      try {
        const res = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
            ...(message.idempotencyKey ? { "Idempotency-Key": message.idempotencyKey } : {}),
          },
          body: JSON.stringify({
            from,
            to: [to],
            reply_to: message.replyTo,
            subject: message.subject,
            text: message.text,
          }),
          signal: AbortSignal.timeout(timeoutMs),
        });
        return res.ok ? ok(undefined) : err({ kind: "delivery_failed" as const });
      } catch (e) {
        const timedOut = e instanceof DOMException && e.name === "TimeoutError";
        return err({ kind: timedOut ? ("timeout" as const) : ("delivery_failed" as const) });
      }
    },
  };
}
