import { describe, expect, it } from "vitest";
import { ACTIONS, can, getRole, type Action, type Role } from "./access";

// Expected matrix written out literally (PLAN.md §4) rather than derived from the implementation,
// so a change to PERMISSIONS that breaks the contract fails here.
const EXPECTED: Record<NonNullable<Role> | "none", Record<Action, boolean>> = {
  owner: { view: true, edit: true, rename: true, share: true, delete: true },
  editor: { view: true, edit: true, rename: false, share: false, delete: false },
  viewer: { view: true, edit: false, rename: false, share: false, delete: false },
  none: { view: false, edit: false, rename: false, share: false, delete: false },
};

describe("can(role, action)", () => {
  const cases = (Object.keys(EXPECTED) as (keyof typeof EXPECTED)[]).flatMap((roleKey) =>
    ACTIONS.map((action) => ({
      roleKey,
      role: (roleKey === "none" ? null : roleKey) as Role,
      action,
      allowed: EXPECTED[roleKey][action],
    })),
  );

  it("covers every role × action", () => {
    expect(cases).toHaveLength(4 * 5);
  });

  it.each(cases)("$roleKey → $action = $allowed", ({ role, action, allowed }) => {
    expect(can(role, action)).toBe(allowed);
  });
});

describe("getRole(doc, userId, shares)", () => {
  const doc = { ownerId: "alice" };
  const shares = [
    { userId: "bob", role: "editor" as const },
    { userId: "carol", role: "viewer" as const },
  ];

  it("returns owner for the document owner", () => {
    expect(getRole(doc, "alice", shares)).toBe("owner");
  });

  it("owner wins even if the owner also appears in shares", () => {
    expect(getRole(doc, "alice", [{ userId: "alice", role: "viewer" }])).toBe("owner");
  });

  it("returns the share role for a shared user", () => {
    expect(getRole(doc, "bob", shares)).toBe("editor");
    expect(getRole(doc, "carol", shares)).toBe("viewer");
  });

  it("returns null for a user with no access", () => {
    expect(getRole(doc, "mallory", shares)).toBeNull();
    expect(getRole(doc, "mallory", [])).toBeNull();
  });
});
