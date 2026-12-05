import { can } from "@/lib/access";
import { requireUser } from "@/lib/auth/session";
import { getDocumentWithAccess } from "@/lib/documents";
import { handle, jsonError, readJson } from "@/lib/http";
import { listMembers, upsertShare } from "@/lib/shares";
import { getUserByEmail, getUserById } from "@/lib/users";
import { idParamSchema, shareInputSchema } from "@/lib/validation";

type Ctx = RouteContext<"/api/documents/[id]/shares">;

// Same response for "missing" and "no access" so non-members can't probe for existence.
const notFound = () => jsonError("NOT_FOUND", "Document not found", 404);
const forbidden = () => jsonError("FORBIDDEN", "Only the owner can manage sharing", 403);

export const GET = handle(async (_req: Request, ctx: Ctx) => {
  const user = await requireUser();
  const { id } = idParamSchema.parse(await ctx.params);

  const found = await getDocumentWithAccess(id, user.id);
  if (!found) return notFound();
  if (!can(found.role, "share")) return forbidden();

  const [owner, members] = await Promise.all([
    getUserById(found.doc.ownerId),
    listMembers(id),
  ]);
  return Response.json({ owner, members });
});

export const POST = handle(async (req: Request, ctx: Ctx) => {
  const user = await requireUser();
  const { id } = idParamSchema.parse(await ctx.params);
  const { email, role } = shareInputSchema.parse(await readJson(req));

  const found = await getDocumentWithAccess(id, user.id);
  if (!found) return notFound();
  if (!can(found.role, "share")) return forbidden();

  const target = await getUserByEmail(email);
  if (!target) return jsonError("NOT_FOUND", "No user with that email", 404);
  // Only the owner gets here, so "yourself" and "the owner" are the same person.
  if (target.id === found.doc.ownerId) {
    return jsonError("VALIDATION_ERROR", "You already own this document", 400);
  }

  await upsertShare(id, target.id, role);
  return Response.json({ userId: target.id, name: target.name, email: target.email, role });
});
