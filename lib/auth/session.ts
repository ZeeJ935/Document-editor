import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { getUserById, type PublicUser } from "@/lib/users";
import { userIdSchema } from "@/lib/validation";
import { UnauthenticatedError } from "./errors";
import { signValue, verifyValue } from "./token";

// Mock auth: the cookie only carries a signed user id. The HMAC stops users from impersonating
// someone else by editing the cookie; it is not a substitute for real authentication.

const COOKIE_NAME = "ajaia_session";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

function getSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("SESSION_SECRET must be set to at least 32 characters (see .env.example).");
  }
  return secret;
}

// cache() dedupes the cookie check + DB lookup when a page and its Header both ask in one request.
export const getCurrentUser = cache(async (): Promise<PublicUser | null> => {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  if (!token) return null;
  const parsed = userIdSchema.safeParse(verifyValue(token, getSecret()));
  if (!parsed.success) return null;
  // Look the user up so a cookie for a deleted user stops working.
  return getUserById(parsed.data);
});

export async function requireUser(): Promise<PublicUser> {
  const user = await getCurrentUser();
  if (!user) throw new UnauthenticatedError();
  return user;
}

export async function signIn(userId: string): Promise<void> {
  (await cookies()).set(COOKIE_NAME, signValue(userId, getSecret()), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });
}

export async function signOut(): Promise<void> {
  (await cookies()).delete(COOKIE_NAME);
}
