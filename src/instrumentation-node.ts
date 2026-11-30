/**
 * Node-only startup checks (kept out of `instrumentation.ts` so the Edge analyzer never
 * sees Node APIs). Validates the environment once per process.
 *
 * The framework only logs an error when the instrumentation hook throws and keeps serving,
 * so we exit explicitly: a bad configuration must never look healthy. On a container host
 * the new slot then never becomes healthy and the deploy aborts with the old version serving.
 */
import { getServerEnv } from "./server/config/env.server";

export function validateEnvironmentOrExit(): void {
  try {
    getServerEnv();
  } catch (e) {
    console.error(e instanceof Error ? e.message : "Invalid environment configuration");
    process.exit(1);
  }
}
