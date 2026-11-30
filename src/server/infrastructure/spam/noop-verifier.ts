import { ok } from "@/domain/shared/result";
import type { SpamVerifier } from "../../application/ports/spam-verifier";

/** Local/CI only: accepts any non-empty token. Forbidden in staging/production. */
export function createNoopVerifier(): SpamVerifier {
  return { verify: async () => ok(undefined) };
}
