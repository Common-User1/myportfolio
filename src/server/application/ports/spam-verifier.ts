import type { Result } from "@/domain/shared/result";

/** `invalid`: the token is bad/expired/used. `unavailable`: the provider could not be reached. */
export type SpamError = { kind: "invalid" | "unavailable" };

export interface SpamVerifier {
  verify(token: string, remoteIp?: string): Promise<Result<void, SpamError>>;
}
