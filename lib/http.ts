import { ZodError } from "zod";
import { UnauthenticatedError } from "@/lib/auth/errors";

export type ErrorCode =
  | "VALIDATION_ERROR"
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "PAYLOAD_TOO_LARGE"
  | "UNSUPPORTED_FILE"
  | "INTERNAL";

export type ApiError = { error: { code: ErrorCode; message: string; details?: unknown } };

export class BadRequestError extends Error {}
export class PayloadTooLargeError extends Error {}

// Generous for rich-text JSON, well under Vercel's 4.5 MB function body limit.
// Shared with import so a converted file is never too big to save afterwards.
export const MAX_JSON_BYTES = 1024 * 1024;

// Empty body → {} so optional-body endpoints (create) work; malformed JSON → 400, not a 500.
export async function readJson(req: Request): Promise<unknown> {
  const text = await req.text();
  if (Buffer.byteLength(text) > MAX_JSON_BYTES) {
    throw new PayloadTooLargeError("Document is too large to save (max 1 MB)");
  }
  if (!text.trim()) return {};
  try {
    return JSON.parse(text);
  } catch {
    throw new BadRequestError("Request body must be valid JSON");
  }
}

export function jsonError(
  code: ErrorCode,
  message: string,
  status: number,
  details?: unknown,
): Response {
  const body: ApiError = {
    error: { code, message, ...(details === undefined ? {} : { details }) },
  };
  return Response.json(body, { status });
}

// Wraps a route handler so no raw exception ever reaches the client: known errors map to the
// PLAN.md §4 contract, anything else becomes a generic 500 and is logged server-side only.
// Route handlers must return jsonError(...) for expected failures; calling notFound()/redirect()
// inside handle() would be caught here and turned into a 500.
export function handle<Args extends unknown[]>(
  fn: (...args: Args) => Promise<Response>,
): (...args: Args) => Promise<Response> {
  return async (...args) => {
    try {
      return await fn(...args);
    } catch (err) {
      if (err instanceof ZodError) {
        // First issue's message is human-readable ("Title cannot be empty"); full list in details.
        const message = err.issues[0]?.message ?? "Invalid request";
        return jsonError("VALIDATION_ERROR", message, 400, err.issues);
      }
      if (err instanceof BadRequestError) {
        return jsonError("VALIDATION_ERROR", err.message, 400);
      }
      if (err instanceof PayloadTooLargeError) {
        return jsonError("PAYLOAD_TOO_LARGE", err.message, 413);
      }
      if (err instanceof UnauthenticatedError) {
        return jsonError("UNAUTHENTICATED", err.message, 401);
      }
      console.error(err);
      return jsonError("INTERNAL", "Something went wrong. Please try again.", 500);
    }
  };
}
