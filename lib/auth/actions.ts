"use server";

import { redirect } from "next/navigation";
import { getUserById } from "@/lib/users";
import { userIdSchema } from "@/lib/validation";
import { signIn, signOut } from "./session";

export async function signInAction(formData: FormData): Promise<void> {
  const parsed = userIdSchema.safeParse(formData.get("userId"));
  // Never trust the posted id blindly: it must be a real seeded user.
  const user = parsed.success ? await getUserById(parsed.data) : null;
  if (!user) redirect("/login?error=unknown-user");
  await signIn(user.id);
  redirect("/");
}

export async function signOutAction(): Promise<void> {
  await signOut();
  redirect("/login");
}
