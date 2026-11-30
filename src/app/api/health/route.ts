export const dynamic = "force-dynamic";

/**
 * Liveness only: performs no dependency calls, so a mail or bot-check outage can never
 * mark the app unhealthy. X-Release proves which build answered (CI_CD_ROADMAP.md C2).
 */
function health(): Response {
  return new Response(JSON.stringify({ status: "ok" }), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Release": process.env.RELEASE_SHA ?? "dev",
    },
  });
}
export const GET = health;
export const HEAD = health;
