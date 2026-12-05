import { can } from "@/lib/access";
import { requireUser } from "@/lib/auth/session";
import { deleteDocument, getDocumentWithAccess, updateDocument } from "@/lib/documents";
import { handle, jsonError, readJson } from "@/lib/http";
import { idParamSchema, updateDocumentSchema } from "@/lib/validation";

type Ctx = RouteContext<"/api/documents/[id]">;

// Same response for "missing" and "no access" so non-members can't probe for existence.
const notFound = () => jsonError("NOT_FOUND", "Document not found", 404);

export const GET = handle(async (_req: Request, ctx: Ctx) => {
  const user = await requireUser();
  const { id } = idParamSchema.parse(await ctx.params);

  const found = await getDocumentWithAccess(id, user.id);
  if (!found) return notFound();

  const { doc, role } = found;
  return Response.json({
    id: doc.id,
    title: doc.title,
    content: doc.content,
    updatedAt: doc.updatedAt,
    role,
  });
});

export const PATCH = handle(async (req: Request, ctx: Ctx) => {
  const user = await requireUser();
  const { id } = idParamSchema.parse(await ctx.params);
  const body = updateDocumentSchema.parse(await readJson(req));

  const found = await getDocumentWithAccess(id, user.id);
  if (!found) return notFound();

  if (body.title !== undefined && !can(found.role, "rename")) {
    return jsonError("FORBIDDEN", "Only the owner can rename this document", 403);
  }
  if (body.content !== undefined && !can(found.role, "edit")) {
    return jsonError("FORBIDDEN", "You have view-only access to this document", 403);
  }

  const doc = await updateDocument(id, user.id, body);
  if (!doc) return notFound();
  return Response.json({ id: doc.id, title: doc.title, updatedAt: doc.updatedAt });
});

export const DELETE = handle(async (_req: Request, ctx: Ctx) => {
  const user = await requireUser();
  const { id } = idParamSchema.parse(await ctx.params);

  const found = await getDocumentWithAccess(id, user.id);
  if (!found) return notFound();
  if (!can(found.role, "delete")) {
    return jsonError("FORBIDDEN", "Only the owner can delete this document", 403);
  }

  await deleteDocument(id);
  return new Response(null, { status: 204 });
});
