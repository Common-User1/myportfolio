import "server-only";
import { createContentQueries } from "./application/use-cases/content-queries";
import { createSubmitContact } from "./application/use-cases/submit-contact";
import { getServerEnv } from "./config/env.server";
import { createFsContentRepository } from "./infrastructure/content/fs-content-repository";
import { createStdoutLogger } from "./infrastructure/logging/stdout-logger";
import { createConsoleMailer } from "./infrastructure/mail/console-mailer";
import { createResendMailer } from "./infrastructure/mail/resend-mailer";
import { createNoopVerifier } from "./infrastructure/spam/noop-verifier";
import { createTurnstileVerifier } from "./infrastructure/spam/turnstile-verifier";

/**
 * Composition root: the ONLY place that names concrete adapters. Swapping a provider
 * means writing one adapter and changing one line here.
 *
 * Two lazy entry points so that static content pages never need (or see) contact secrets:
 *  - getContent(): file-based content, no environment required.
 *  - getContact(): validated environment, mailer, bot check; used only by the API route.
 */
let content: ReturnType<typeof createContentQueries> | undefined;
export function getContent() {
  return (content ??= createContentQueries(createFsContentRepository(process.cwd())));
}

function buildContact() {
  const env = getServerEnv();
  const logger = createStdoutLogger(env.LOG_LEVEL);

  const mailer =
    env.MAILER_DRIVER === "resend"
      ? createResendMailer({
          apiKey: env.RESEND_API_KEY!,
          from: env.CONTACT_FROM_EMAIL!,
          to: env.CONTACT_TO_EMAIL!,
        })
      : createConsoleMailer();

  const verifier =
    env.SPAM_VERIFIER === "turnstile" ? createTurnstileVerifier(env.TURNSTILE_SECRET_KEY!) : createNoopVerifier();

  return { env, logger, submitContact: createSubmitContact({ mailer, verifier, logger }) };
}

let contact: ReturnType<typeof buildContact> | undefined;
export function getContact() {
  return (contact ??= buildContact());
}

