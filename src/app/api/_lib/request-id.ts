import { randomUUID } from "node:crypto";

/** Accept a well-formed caller-supplied ID for log correlation, otherwise mint one. */
export function getRequestId(req: Request): string {
  const supplied = req.headers.get("x-request-id");
  return supplied && /^[A-Za-z0-9-]{8,64}$/.test(supplied) ? supplied : randomUUID();
}
