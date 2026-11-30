import "server-only";
import { err, ok } from "@/domain/shared/result";
import type { SpamVerifier } from "../../application/ports/spam-verifier";

const SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

/** Fails closed: if the provider cannot be reached the form is unavailable, not open. */
export function createTurnstileVerifier(secret: string, timeoutMs = 3000): SpamVerifier {
  return {
    async verify(token, remoteIp) {
      try {
        const form = new URLSearchParams({ secret, response: token });
        if (remoteIp) form.set("remoteip", remoteIp);
        const res = await fetch(SITEVERIFY_URL, {
          method: "POST",
          body: form,
          signal: AbortSignal.timeout(timeoutMs),
        });
        if (!res.ok) return err({ kind: "unavailable" as const });
        const data: unknown = await res.json();
        const success = typeof data === "object" && data !== null && (data as { success?: unknown }).success === true;
        return success ? ok(undefined) : err({ kind: "invalid" as const });
      } catch {
        return err({ kind: "unavailable" as const });
      }
    },
  };
}
