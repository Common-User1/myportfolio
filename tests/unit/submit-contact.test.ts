import { describe, expect, it, vi } from "vitest";
import { err, ok } from "@/domain/shared/result";
import type { Logger } from "@/server/application/ports/logger";
import type { Mailer } from "@/server/application/ports/mailer";
import type { SpamVerifier } from "@/server/application/ports/spam-verifier";
import { createSubmitContact } from "@/server/application/use-cases/submit-contact";

const body = { name: "Alex", email: "alex@example.com", message: "Hello, an internship opening.", turnstileToken: "tok", website: "" };
const logger: Logger = { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() };

function setup(overrides: { verify?: SpamVerifier["verify"]; send?: Mailer["send"] } = {}) {
  const calls: string[] = [];
  const verifier: SpamVerifier = {
    verify: overrides.verify ?? (async () => (calls.push("verify"), ok(undefined))),
  };
  const mailer: Mailer = { send: overrides.send ?? (async () => (calls.push("send"), ok(undefined))) };
  const send = vi.spyOn(mailer, "send");
  const verify = vi.spyOn(verifier, "verify");
  return { submit: createSubmitContact({ mailer, verifier, logger }), send, verify, calls };
}

describe("submitContact", () => {
  it("verifies, then sends, and returns success", async () => {
    const { submit, send, verify } = setup();
    const r = await submit(body, { idempotencyKey: "k1", remoteIp: "203.0.113.5" });
    expect(r).toEqual({ ok: true, value: { honeypot: false } });
    expect(verify).toHaveBeenCalledWith("tok", "203.0.113.5");
    expect(send).toHaveBeenCalledOnce();
    const message = send.mock.calls[0]![0];
    expect(message.replyTo).toBe("alex@example.com");
    expect(message.subject).toBe("Portfolio contact: Alex");
    expect(message.idempotencyKey).toBe("k1");
    expect(message.text).toContain("Hello, an internship opening.");
  });

  it("honeypot: reports success and does nothing else", async () => {
    const { submit, send, verify } = setup();
    const r = await submit({ ...body, website: "http://spam.example" });
    expect(r).toEqual({ ok: true, value: { honeypot: true } });
    expect(verify).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });

  it("validates BEFORE spending the single-use bot token", async () => {
    const { submit, send, verify } = setup();
    const r = await submit({ ...body, email: "nope" });
    expect(r.ok === false && r.error.kind).toBe("validation");
    expect(verify).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });

  it("returns per-field errors", async () => {
    const { submit } = setup();
    const r = await submit({ ...body, name: "", message: "x" });
    expect(r.ok === false && r.error.kind === "validation" && Object.keys(r.error.errors).sort()).toEqual(["message", "name"]);
  });

  it("rejects non-objects and unknown keys as bad_request", async () => {
    const { submit } = setup();
    expect((await submit("text")).ok).toBe(false);
    expect((await submit([])).ok).toBe(false);
    const r = await submit({ ...body, injected: true });
    expect(r.ok === false && r.error.kind).toBe("bad_request");
  });

  it("maps an invalid token to bot_check_failed and never sends", async () => {
    const { submit, send } = setup({ verify: async () => err({ kind: "invalid" }) });
    const r = await submit(body);
    expect(r.ok === false && r.error.kind).toBe("bot_check_failed");
    expect(send).not.toHaveBeenCalled();
  });

  it("fails closed when verification is unavailable", async () => {
    const { submit, send } = setup({ verify: async () => err({ kind: "unavailable" }) });
    const r = await submit(body);
    expect(r.ok === false && r.error.kind).toBe("verification_unavailable");
    expect(send).not.toHaveBeenCalled();
  });

  it("maps mail failures to delivery_failed", async () => {
    const { submit } = setup({ send: async () => err({ kind: "delivery_failed" }) });
    const r = await submit(body);
    expect(r.ok === false && r.error.kind).toBe("delivery_failed");
  });

  it("sanitizes the name used in the subject (header injection)", async () => {
    const { submit, send } = setup();
    await submit({ ...body, name: "Alex\r\nBcc: evil@example.com" });
    expect(send.mock.calls[0]![0].subject).not.toMatch(/[\r\n]/);
  });
});
