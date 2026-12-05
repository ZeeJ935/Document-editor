// Single source of truth for authorization (PLAN.md §4 access model). Pure: no DB imports,
// so the full matrix is unit-tested and every route asks `can()` instead of comparing roles inline.

export const SHARE_ROLES = ["viewer", "editor"] as const;
export type ShareRole = (typeof SHARE_ROLES)[number];
export type Role = "owner" | ShareRole | null;
export type Action = "view" | "edit" | "rename" | "share" | "delete";

export const ACTIONS: readonly Action[] = ["view", "edit", "rename", "share", "delete"];

const PERMISSIONS: Record<Exclude<Role, null>, ReadonlySet<Action>> = {
  owner: new Set<Action>(["view", "edit", "rename", "share", "delete"]),
  editor: new Set<Action>(["view", "edit"]),
  viewer: new Set<Action>(["view"]),
};

export function getRole(
  doc: { ownerId: string },
  userId: string,
  shares: ReadonlyArray<{ userId: string; role: ShareRole }>,
): Role {
  if (doc.ownerId === userId) return "owner";
  return shares.find((s) => s.userId === userId)?.role ?? null;
}

export function can(role: Role, action: Action): boolean {
  return role !== null && PERMISSIONS[role].has(action);
}
