import { ContactInputSchema, toFieldErrors, type FieldErrors } from "@/domain/contact/contact.schema";
import { err, ok, type Result } from "@/domain/shared/result";
import type { Logger } from "../ports/logger";
import type { Mailer } from "../ports/mailer";
import type { SpamVerifier } from "../ports/spam-verifier";

export type SubmitContactDeps = { mailer: Mailer; verifier: SpamVerifier; logger: Logger };
export type SubmitContactMeta = { remoteIp?: string | undefined; idempotencyKey?: string | undefined };

export type SubmitContactError =
  | { kind: "bad_request" }
  | { kind: "validation"; errors: FieldErrors }
  | { kind: "bot_check_failed" }
  | { kind: "verification_unavailable" }
  | { kind: "delivery_failed" };

export type SubmitContactSuccess = { honeypot: boolean };

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/**
 * Processing order is normative (API.md §3.1): honeypot, validate, THEN verify the
 * single-use bot token, THEN send. Free local checks run before any spend.
 */
export function createSubmitContact({ mailer, verifier, logger }: SubmitContactDeps) {
  return async function submitContact(
    body: unknown,
    meta: SubmitContactMeta = {},
  ): Promise<Result<SubmitContactSuccess, SubmitContactError>> {
    if (!isRecord(body)) return err({ kind: "bad_request" });

    // Honeypot: pretend success, send nothing.
    if (typeof body.website === "string" && body.website.trim() !== "") {
      logger.info("contact.honeypot");
      return ok({ honeypot: true });
    }

    const parsed = ContactInputSchema.safeParse(body);
    if (!parsed.success) {
      if (parsed.error.issues.some((i) => i.code === "unrecognized_keys")) return err({ kind: "bad_request" });
      return err({ kind: "validation", errors: toFieldErrors(parsed.error) });
    }
    const input = parsed.data;

    const verdict = await verifier.verify(input.turnstileToken, meta.remoteIp);
    if (!verdict.ok) {
      return err({ kind: verdict.error.kind === "invalid" ? "bot_check_failed" : "verification_unavailable" });
    }

    const sent = await mailer.send({
      replyTo: input.email,
      subject: `Portfolio contact: ${input.name.slice(0, 60)}`,
      text: `Name: ${input.name}\nEmail: ${input.email}\n\nMessage:\n${input.message}\n`,
      idempotencyKey: meta.idempotencyKey,
    });
    if (!sent.ok) return err({ kind: "delivery_failed" });

    return ok({ honeypot: false });
  };
}
export type SubmitContact = ReturnType<typeof createSubmitContact>;
