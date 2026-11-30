import { getContact } from "@/server/container";
import { isAllowedOrigin } from "../_lib/check-origin";
import { BodyTooLargeError, readJsonBody } from "../_lib/read-json-body";
import { getRequestId } from "../_lib/request-id";
import { errorResponse, json } from "../_lib/respond";

export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 8 * 1024;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Thin HTTP adapter: guards, parse, call the use case, map the Result to a status (API.md §3.1). */
export async function POST(req: Request): Promise<Response> {
  const started = Date.now();
  const requestId = getRequestId(req);
  let contact: ReturnType<typeof getContact>;
  try {
    contact = getContact();
  } catch {
    // Misconfiguration: never echo details to the client.
    console.error(JSON.stringify({ level: "error", event: "contact.config_invalid", requestId }));
    return errorResponse(500, "INTERNAL", requestId);
  }
  const { env, logger, submitContact } = contact;

  const done = (response: Response, code: string) => {
    logger.info("contact.outcome", { requestId, code, status: response.status, latencyMs: Date.now() - started });
    return response;
  };

  if (!isAllowedOrigin(req, new URL(env.SITE_URL).origin)) {
    return done(errorResponse(403, "FORBIDDEN_ORIGIN", requestId), "FORBIDDEN_ORIGIN");
  }
  if (!(req.headers.get("content-type") ?? "").toLowerCase().startsWith("application/json")) {
    return done(errorResponse(415, "UNSUPPORTED_MEDIA_TYPE", requestId), "UNSUPPORTED_MEDIA_TYPE");
  }

  let body: unknown;
  try {
    body = await readJsonBody(req, MAX_BODY_BYTES);
  } catch (e) {
    if (e instanceof BodyTooLargeError) return done(errorResponse(413, "TOO_LARGE", requestId), "TOO_LARGE");
    return done(errorResponse(400, "BAD_REQUEST", requestId), "BAD_REQUEST");
  }
  if (body === undefined) return done(errorResponse(400, "BAD_REQUEST", requestId), "BAD_REQUEST");

  const key = req.headers.get("idempotency-key");
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const result = await submitContact(body, {
    idempotencyKey: key && UUID.test(key) ? key : undefined,
    remoteIp: forwarded || undefined,
  });

  if (result.ok) return done(json(200, { ok: true }, requestId), "OK");

  const e = result.error;
  switch (e.kind) {
    case "bad_request":
      return done(errorResponse(400, "BAD_REQUEST", requestId), "BAD_REQUEST");
    case "validation":
      return done(errorResponse(422, "VALIDATION", requestId, { errors: e.errors }), "VALIDATION");
    case "bot_check_failed":
      return done(errorResponse(400, "BOT_CHECK_FAILED", requestId), "BOT_CHECK_FAILED");
    case "verification_unavailable":
      return done(errorResponse(503, "VERIFICATION_UNAVAILABLE", requestId), "VERIFICATION_UNAVAILABLE");
    case "delivery_failed":
      return done(errorResponse(502, "DELIVERY_FAILED", requestId), "DELIVERY_FAILED");
  }
}

/** Any other method gets a consistent JSON 405 with an Allow header. */
function methodNotAllowed(req: Request): Response {
  return errorResponse(405, "METHOD_NOT_ALLOWED", getRequestId(req), { headers: { Allow: "POST" } });
}
export const GET = methodNotAllowed;
export const PUT = methodNotAllowed;
export const PATCH = methodNotAllowed;
export const DELETE = methodNotAllowed;
