// Client-side: turn a failed API response into the human-readable message from the PLAN.md §4
// error contract, falling back to a generic message for non-JSON failures (e.g. proxy errors).
export async function apiErrorMessage(res: Response): Promise<string> {
  try {
    const body: unknown = await res.json();
    if (
      typeof body === "object" &&
      body !== null &&
      "error" in body &&
      typeof body.error === "object" &&
      body.error !== null &&
      "message" in body.error &&
      typeof body.error.message === "string"
    ) {
      return body.error.message;
    }
  } catch {
    // fall through to the generic message
  }
  return `Request failed (${res.status}). Please try again.`;
}
