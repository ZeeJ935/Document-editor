import { can } from "@/lib/access";
import { requireUser } from "@/lib/auth/session";
import { getDocumentWithAccess } from "@/lib/documents";
import { handle, jsonError } from "@/lib/http";
import { removeShare } from "@/lib/shares";
import { shareParamSchema } from "@/lib/validation";

type Ctx = RouteContext<"/api/documents/[id]/shares/[userId]">;

export const DELETE = handle(async (_req: Request, ctx: Ctx) => {
  const user = await requireUser();
  const { id, userId } = shareParamSchema.parse(await ctx.params);

  const found = await getDocumentWithAccess(id, user.id);
  if (!found) return jsonError("NOT_FOUND", "Document not found", 404);
  if (!can(found.role, "share")) {
    return jsonError("FORBIDDEN", "Only the owner can manage sharing", 403);
  }
  if (userId === found.doc.ownerId) {
    return jsonError("VALIDATION_ERROR", "The owner can't be removed", 400);
  }

  // Idempotent: removing someone who already has no access is the desired end state.
  await removeShare(id, userId);
  return new Response(null, { status: 204 });
});
