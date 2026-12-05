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
        return jsonError("VALIDATION_ERROR", "Invalid request", 400, err.issues);
      }
      if (err instanceof UnauthenticatedError) {
        return jsonError("UNAUTHENTICATED", err.message, 401);
      }
      console.error(err);
      return jsonError("INTERNAL", "Something went wrong. Please try again.", 500);
    }
  };
}
