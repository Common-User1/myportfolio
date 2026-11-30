import { z } from "zod";

const emptyToUndefined = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);
const optionalString = z.preprocess(emptyToUndefined, z.string().min(1).optional());

const Schema = z.object({
  APP_ENV: z.enum(["local", "ci", "staging", "production"]).default("local"),
  SITE_URL: z.url().default("http://localhost:3000"),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
  RELEASE_SHA: optionalString,
  MAILER_DRIVER: z.enum(["resend", "console"]).default("console"),
  SPAM_VERIFIER: z.enum(["turnstile", "noop"]).default("noop"),
  CONTACT_TO_EMAIL: z.preprocess(emptyToUndefined, z.email().optional()),
  CONTACT_FROM_EMAIL: z.preprocess(emptyToUndefined, z.email().optional()),
  RESEND_API_KEY: optionalString,
  TURNSTILE_SECRET_KEY: optionalString,
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: optionalString,
});

export type ServerEnv = z.infer<typeof Schema>;

/**
 * Pure and testable. Cross-variable rules (API.md §1.3, as refined by CI_CD_ROADMAP.md C1):
 * staging and production must use real adapters and https. Error messages name variables, never values.
 */
export function parseServerEnv(source: Record<string, string | undefined>): ServerEnv {
  const result = Schema.superRefine((env, ctx) => {
    const add = (path: string, message: string) => ctx.addIssue({ code: "custom", path: [path], message });
    const live = env.APP_ENV === "staging" || env.APP_ENV === "production";

    if (live && env.MAILER_DRIVER !== "resend") add("MAILER_DRIVER", "Console mailer is not allowed in staging or production");
    if (live && env.SPAM_VERIFIER !== "turnstile") add("SPAM_VERIFIER", "No-op bot check is not allowed in staging or production");
    if (live && !env.SITE_URL.startsWith("https://")) add("SITE_URL", "Must use https in staging or production");
    if (env.SITE_URL.endsWith("/")) add("SITE_URL", "Must not end with a trailing slash");

    if (env.MAILER_DRIVER === "resend") {
      if (!env.RESEND_API_KEY) add("RESEND_API_KEY", "Required when MAILER_DRIVER=resend");
      if (!env.CONTACT_TO_EMAIL) add("CONTACT_TO_EMAIL", "Required when MAILER_DRIVER=resend");
      if (!env.CONTACT_FROM_EMAIL) add("CONTACT_FROM_EMAIL", "Required when MAILER_DRIVER=resend");
    }
    if (env.SPAM_VERIFIER === "turnstile") {
      if (!env.TURNSTILE_SECRET_KEY) add("TURNSTILE_SECRET_KEY", "Required when SPAM_VERIFIER=turnstile");
      if (!env.NEXT_PUBLIC_TURNSTILE_SITE_KEY) add("NEXT_PUBLIC_TURNSTILE_SITE_KEY", "Required when SPAM_VERIFIER=turnstile");
    }
  }).safeParse(source);

  if (!result.success) {
    const lines = result.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`);
    throw new Error(`Invalid environment configuration:\n${lines.join("\n")}`);
  }
  return result.data;
}

let cached: ServerEnv | undefined;
/** Validated once per process. Read secrets only through this function, only in server code. */
export function getServerEnv(): ServerEnv {
  return (cached ??= parseServerEnv(process.env));
}
