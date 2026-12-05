---
name: new-api-route
description: Pattern for creating or changing any Next.js Route Handler under app/api. Use whenever adding or editing an API endpoint so auth, validation, access checks and errors stay consistent.
---

# New API route pattern

Every route handler follows this exact order. No exceptions.

```ts
// app/api/documents/[id]/route.ts
import { NextRequest } from "next/server";
import { handle, jsonError } from "@/lib/http";
import { requireUser } from "@/lib/auth/session";
import { getDocumentWithAccess } from "@/lib/documents";
import { can } from "@/lib/access";
import { updateDocumentSchema, idParamSchema } from "@/lib/validation";

export const PATCH = handle(async (req: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireUser();                       // 1. auth  → 401
  const { id } = idParamSchema.parse(await ctx.params);   // 2. params → 400 (ZodError mapped by handle)
  const body = updateDocumentSchema.parse(await req.json()); // 3. body → 400

  const found = await getDocumentWithAccess(id, user.id); // 4. load + role
  if (!found) return jsonError("NOT_FOUND", "Document not found", 404); // non-members get 404

  if (body.title !== undefined && !can(found.role, "rename"))
    return jsonError("FORBIDDEN", "Only the owner can rename this document", 403);
  if (body.content !== undefined && !can(found.role, "edit"))
    return jsonError("FORBIDDEN", "You have view-only access", 403);

  // 5. act — set updated_at / updated_by on writes
  // 6. return Response.json(data)
});
```

## Rules
- Params are a Promise in Next.js 16 — always `await ctx.params`.
- `handle()` in `lib/http.ts` maps `ZodError` → 400 `VALIDATION_ERROR`, `UnauthenticatedError` → 401, unknown → 500 `INTERNAL` (logs server-side, never leaks stack).
- Never trust user IDs from the body for identity; identity comes only from `requireUser()`.
- Role logic only via `can(role, action)` from `lib/access.ts`. Never inline `role === 'owner'` checks in routes.
- If you add an action, add it to the access matrix in `lib/access.ts` AND a test case in `lib/access.test.ts`.
- Return only fields the UI needs (no password-like or internal fields).
