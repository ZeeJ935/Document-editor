import "server-only";
import { asc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { users, type User } from "@/lib/db/schema";

export type PublicUser = Pick<User, "id" | "email" | "name">;

const publicColumns = { id: users.id, email: users.email, name: users.name };

export async function getUserById(id: string): Promise<PublicUser | null> {
  const rows = await db.select(publicColumns).from(users).where(eq(users.id, id)).limit(1);
  return rows[0] ?? null;
}

export async function listUsers(): Promise<PublicUser[]> {
  return db.select(publicColumns).from(users).orderBy(asc(users.name));
}

export async function getUserByEmail(email: string): Promise<PublicUser | null> {
  const rows = await db.select(publicColumns).from(users).where(eq(users.email, email)).limit(1);
  return rows[0] ?? null;
}
