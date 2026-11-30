/** Runs once when the server process starts (Twelve-Factor III: validate config up front). */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.NEXT_PHASE !== "phase-production-build") {
    const { validateEnvironmentOrExit } = await import("./instrumentation-node");
    validateEnvironmentOrExit();
  }
}
