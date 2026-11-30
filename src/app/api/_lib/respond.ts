export type ErrorCode =
  | "BAD_REQUEST"
  | "BOT_CHECK_FAILED"
  | "FORBIDDEN_ORIGIN"
  | "METHOD_NOT_ALLOWED"
  | "TOO_LARGE"
  | "UNSUPPORTED_MEDIA_TYPE"
  | "VALIDATION"
  | "RATE_LIMITED"
  | "INTERNAL"
  | "DELIVERY_FAILED"
  | "VERIFICATION_UNAVAILABLE";

const MESSAGES: Record<ErrorCode, string> = {
  BAD_REQUEST: "The request could not be understood.",
  BOT_CHECK_FAILED: "We could not verify the form. Please try again.",
  FORBIDDEN_ORIGIN: "This request is not allowed.",
  METHOD_NOT_ALLOWED: "Method not allowed.",
  TOO_LARGE: "Your message is too long.",
  UNSUPPORTED_MEDIA_TYPE: "Unsupported content type.",
  VALIDATION: "Some fields need attention.",
  RATE_LIMITED: "Too many attempts. Please try again shortly.",
  INTERNAL: "Something went wrong.",
  DELIVERY_FAILED: "Your message could not be delivered.",
  VERIFICATION_UNAVAILABLE: "The verification service is unavailable right now.",
};

/** Every API response is JSON, `no-store`, and carries the request ID (API.md §2). */
export function json(status: number, body: unknown, requestId: string, extra: HeadersInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Request-Id": requestId,
      ...extra,
    },
  });
}

export function errorResponse(
  status: number,
  code: ErrorCode,
  requestId: string,
  extra?: { errors?: Record<string, string>; headers?: HeadersInit },
): Response {
  return json(
    status,
    { ok: false, code, message: MESSAGES[code], ...(extra?.errors ? { errors: extra.errors } : {}) },
    requestId,
    extra?.headers,
  );
}
