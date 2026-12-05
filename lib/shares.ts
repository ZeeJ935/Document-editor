import "server-only";
import { and, asc, eq } from "drizzle-orm";
import type { ShareRole } from "@/lib/access";
import { db } from "@/lib/db";
import { documentShares, users } from "@/lib/db/schema";

export type Member = { userId: string; name: string; email: string; role: ShareRole };

export async function listMembers(documentId: string): Promise<Member[]> {
  return db
    .select({
      userId: users.id,
      name: users.name,
      email: users.email,
      role: documentShares.role,
    })
    .from(documentShares)
    .innerJoin(users, eq(users.id, documentShares.userId))
    .where(eq(documentShares.documentId, documentId))
    .orderBy(asc(users.name));
}

// Upsert so "share again with a different role" and "change role" are the same operation.
export async function upsertShare(
  documentId: string,
  userId: string,
  role: ShareRole,
): Promise<void> {
  await db
    .insert(documentShares)
    .values({ documentId, userId, role })
    .onConflictDoUpdate({
      target: [documentShares.documentId, documentShares.userId],
      set: { role },
    });
}

export async function removeShare(documentId: string, userId: string): Promise<void> {
  await db
    .delete(documentShares)
    .where(and(eq(documentShares.documentId, documentId), eq(documentShares.userId, userId)));
}
