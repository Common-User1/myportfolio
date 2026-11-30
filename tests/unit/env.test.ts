import { describe, expect, it } from "vitest";
import { parseServerEnv } from "@/server/config/env.server";

const live = {
  APP_ENV: "production", SITE_URL: "https://example.com", MAILER_DRIVER: "resend", SPAM_VERIFIER: "turnstile",
  RESEND_API_KEY: "k", CONTACT_TO_EMAIL: "me@example.com", CONTACT_FROM_EMAIL: "site@example.com",
  TURNSTILE_SECRET_KEY: "s", NEXT_PUBLIC_TURNSTILE_SITE_KEY: "p",
};

describe("parseServerEnv", () => {
  it("accepts local defaults", () => {
    const env = parseServerEnv({});
    expect(env.APP_ENV).toBe("local");
    expect(env.MAILER_DRIVER).toBe("console");
  });
  it("accepts a complete production configuration", () => {
    expect(parseServerEnv(live).APP_ENV).toBe("production");
  });
  it("forbids fake adapters in staging and production", () => {
    expect(() => parseServerEnv({ ...live, MAILER_DRIVER: "console" })).toThrow(/Console mailer is not allowed/);
    expect(() => parseServerEnv({ ...live, APP_ENV: "staging", SPAM_VERIFIER: "noop" })).toThrow(/No-op bot check/);
  });
  it("requires https and no trailing slash", () => {
    expect(() => parseServerEnv({ ...live, SITE_URL: "http://example.com" })).toThrow(/https/);
    expect(() => parseServerEnv({ SITE_URL: "http://localhost:3000/" })).toThrow(/trailing slash/);
  });
  it("names missing variables without echoing secrets", () => {
    let message = "";
    try {
      parseServerEnv({ ...live, RESEND_API_KEY: "", TURNSTILE_SECRET_KEY: "super-secret-value" , NEXT_PUBLIC_TURNSTILE_SITE_KEY: ""});
    } catch (e) {
      message = (e as Error).message;
    }
    expect(message).toMatch(/RESEND_API_KEY/);
    expect(message).toMatch(/NEXT_PUBLIC_TURNSTILE_SITE_KEY/);
    expect(message).not.toMatch(/super-secret-value/);
  });
  it("allows ci to use fakes", () => {
    expect(parseServerEnv({ APP_ENV: "ci" }).SPAM_VERIFIER).toBe("noop");
  });
});
