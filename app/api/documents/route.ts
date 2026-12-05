import { requireUser } from "@/lib/auth/session";
import { createDocument, listOwned, listShared } from "@/lib/documents";
import { handle, readJson } from "@/lib/http";
import { createDocumentSchema } from "@/lib/validation";

export const GET = handle(async () => {
  const user = await requireUser();
  const [owned, shared] = await Promise.all([listOwned(user.id), listShared(user.id)]);
  return Response.json({ owned, shared });
});

export const POST = handle(async (req: Request) => {
  const user = await requireUser();
  const body = createDocumentSchema.parse(await readJson(req));
  const doc = await createDocument(user.id, body.title, body.content);
  return Response.json({ id: doc.id, title: doc.title, updatedAt: doc.updatedAt }, { status: 201 });
});
