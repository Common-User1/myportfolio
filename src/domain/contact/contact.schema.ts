import { z } from "zod";

/** Strip control characters (including CR/LF) so values are safe in email headers (BR-10). */
export function sanitizeHeaderValue(value: string): string {
  return value.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim();
}

export const CONTACT_LIMITS = { nameMin: 2, nameMax: 80, messageMin: 10, messageMax: 2000, tokenMax: 2048 } as const;

const name = z
  .string({ error: "Enter your name (at least 2 characters)" })
  .transform(sanitizeHeaderValue)
  .pipe(
    z
      .string()
      .min(CONTACT_LIMITS.nameMin, "Enter your name (at least 2 characters)")
      .max(CONTACT_LIMITS.nameMax, "Name must be 80 characters or fewer"),
  );

const email = z
  .string({ error: "Enter an email address like name@example.com" })
  .trim()
  .pipe(z.email("Enter an email address like name@example.com").max(254, "Email address is too long"));

const message = z
  .string({ error: "Write a message of at least 10 characters" })
  .trim()
  .min(CONTACT_LIMITS.messageMin, "Write a message of at least 10 characters")
  .max(CONTACT_LIMITS.messageMax, "Message must be 2000 characters or fewer");

/** The three visitor-facing fields; also used for instant client-side validation. */
export const ContactFieldsSchema = z.strictObject({ name, email, message });
export type ContactFields = z.infer<typeof ContactFieldsSchema>;

/** Full request body. Unknown keys are rejected (API.md: BAD_REQUEST). */
export const ContactInputSchema = z.strictObject({
  name,
  email,
  message,
  turnstileToken: z.string({ error: "Complete the check" }).min(1, "Complete the check").max(CONTACT_LIMITS.tokenMax),
  website: z.string().optional(), // honeypot
});
export type ContactInput = z.infer<typeof ContactInputSchema>;

export type FieldErrors = Partial<Record<"name" | "email" | "message" | "turnstileToken", string>>;

/** Collapse zod issues to the first message per field. */
export function toFieldErrors(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "");
    if ((key === "name" || key === "email" || key === "message" || key === "turnstileToken") && !out[key]) {
      out[key] = issue.message;
    }
  }
  return out;
}
