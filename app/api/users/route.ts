import { requireUser } from "@/lib/auth/session";
import { handle } from "@/lib/http";
import { listUsers } from "@/lib/users";

// Seeded users for the share picker. Any signed-in user may list them (mock auth, 3 accounts).
export const GET = handle(async () => {
  await requireUser();
  return Response.json({ users: await listUsers() });
});
