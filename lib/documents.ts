import "server-only";
import type { JSONContent } from "@tiptap/react";
import { and, desc, eq } from "drizzle-orm";
import { getRole, type Role, type ShareRole } from "@/lib/access";
import { db } from "@/lib/db";
import { documents, documentShares, users, type Document } from "@/lib/db/schema";

const EMPTY_DOC: JSONContent = { type: "doc", content: [{ type: "paragraph" }] };

export type DocumentSummary = { id: string; title: string; updatedAt: Date };
export type SharedDocumentSummary = DocumentSummary & { ownerName: string; role: ShareRole };

export async function listOwned(userId: string): Promise<DocumentSummary[]> {
  return db
    .select({ id: documents.id, title: documents.title, updatedAt: documents.updatedAt })
    .from(documents)
    .where(eq(documents.ownerId, userId))
    .orderBy(desc(documents.updatedAt));
}

export async function listShared(userId: string): Promise<SharedDocumentSummary[]> {
  return db
    .select({
      id: documents.id,
      title: documents.title,
      updatedAt: documents.updatedAt,
      ownerName: users.name,
      role: documentShares.role,
    })
    .from(documentShares)
    .innerJoin(documents, eq(documents.id, documentShares.documentId))
    .innerJoin(users, eq(users.id, documents.ownerId))
    .where(eq(documentShares.userId, userId))
    .orderBy(desc(documents.updatedAt));
}

/** null when the document doesn't exist OR the user has no access — callers 404 both alike. */
export async function getDocumentWithAccess(
  id: string,
  userId: string,
): Promise<{ doc: Document; role: NonNullable<Role> } | null> {
  const rows = await db
    .select({ doc: documents, share: { userId: documentShares.userId, role: documentShares.role } })
    .from(documents)
    .leftJoin(
      documentShares,
      and(eq(documentShares.documentId, documents.id), eq(documentShares.userId, userId)),
    )
    .where(eq(documents.id, id))
    .limit(1);

  const row = rows[0];
  if (!row) return null;
  const role = getRole(row.doc, userId, row.share ? [row.share] : []);
  return role ? { doc: row.doc, role } : null;
}

export async function createDocument(
  ownerId: string,
  title?: string,
  content?: JSONContent,
): Promise<Document> {
  const [doc] = await db
    .insert(documents)
    .values({
      ownerId,
      updatedBy: ownerId,
      content: content ?? EMPTY_DOC,
      ...(title === undefined ? {} : { title }),
    })
    .returning();
  return doc;
}

export async function updateDocument(
  id: string,
  userId: string,
  changes: { title?: string; content?: JSONContent },
): Promise<Document | null> {
  const [doc] = await db
    .update(documents)
    .set({ ...changes, updatedAt: new Date(), updatedBy: userId })
    .where(eq(documents.id, id))
    .returning();
  // null if the doc was deleted between the caller's access check and this write.
  return doc ?? null;
}

export async function deleteDocument(id: string): Promise<void> {
  await db.delete(documents).where(eq(documents.id, id));
}
