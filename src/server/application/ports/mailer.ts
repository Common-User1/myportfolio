import type { Result } from "@/domain/shared/result";

export type MailMessage = {
  replyTo: string;
  subject: string;
  /** Plain text only: never HTML (prevents markup injection). */
  text: string;
  idempotencyKey?: string | undefined;
};
export type MailError = { kind: "delivery_failed" | "timeout" };

/** Sender and recipient are adapter configuration, not use-case concerns. */
export interface Mailer {
  send(message: MailMessage): Promise<Result<void, MailError>>;
}
