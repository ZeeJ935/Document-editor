import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Role } from "@/lib/access";

// Route-level guard tests: the DB layer is mocked so these check only the order of checks
// (auth → validation → membership → `share` permission → target rules) in the real handlers.
const OWNER = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const DOC = "33333333-3333-4333-8333-333333333333";

const state: { role: Role } = { role: "owner" };

vi.mock("@/lib/auth/session", () => ({
  requireUser: vi.fn(async () => ({ id: OWNER, name: "Owner", email: "owner@ajaia.test" })),
}));
vi.mock("@/lib/documents", () => ({
  getDocumentWithAccess: vi.fn(async () =>
    state.role ? { doc: { id: DOC, ownerId: OWNER }, role: state.role } : null,
  ),
}));
vi.mock("@/lib/shares", () => ({
  listMembers: vi.fn(async () => []),
  upsertShare: vi.fn(async () => undefined),
  removeShare: vi.fn(async () => undefined),
}));
vi.mock("@/lib/users", () => ({
  getUserById: vi.fn(async () => ({ id: OWNER, name: "Owner", email: "owner@ajaia.test" })),
  getUserByEmail: vi.fn(async (email: string) => {
    if (email === "owner@ajaia.test") return { id: OWNER, name: "Owner", email };
    if (email === "carol@ajaia.test") return { id: OTHER, name: "Carol", email };
    return null;
  }),
}));

const { GET, POST } = await import("./route");
const { DELETE } = await import("./[userId]/route");
const { upsertShare, removeShare } = await import("@/lib/shares");

const ctx = (params: Record<string, string>) => ({ params: Promise.resolve(params) }) as never;
const post = (body: unknown) =>
  POST(
    new Request("http://test/x", { method: "POST", body: JSON.stringify(body) }),
    ctx({ id: DOC }),
  );
const del = (userId: string) => DELETE(new Request("http://test/x"), ctx({ id: DOC, userId }));
const get = () => GET(new Request("http://test/x"), ctx({ id: DOC }));

const carolEditor = { email: "carol@ajaia.test", role: "editor" };

beforeEach(() => {
  state.role = "owner";
  vi.mocked(upsertShare).mockClear();
  vi.mocked(removeShare).mockClear();
});

describe("share routes: who may manage sharing", () => {
  it.each([
    ["editor", 403],
    ["viewer", 403],
    [null, 404],
  ] as const)(
    "role %s gets %i on GET, POST and DELETE and nothing is written",
    async (role, status) => {
      state.role = role;
      expect((await get()).status).toBe(status);
      expect((await post(carolEditor)).status).toBe(status);
      expect((await del(OTHER)).status).toBe(status);
      expect(upsertShare).not.toHaveBeenCalled();
      expect(removeShare).not.toHaveBeenCalled();
    },
  );

  it("the owner can list, share and remove", async () => {
    expect((await get()).status).toBe(200);
    const res = await post(carolEditor);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ userId: OTHER, role: "editor" });
    expect(upsertShare).toHaveBeenCalledWith(DOC, OTHER, "editor");
    expect((await del(OTHER)).status).toBe(204);
    expect(removeShare).toHaveBeenCalledWith(DOC, OTHER);
  });
});

describe("share routes: target validation", () => {
  async function errorOf(res: Response) {
    return { status: res.status, ...((await res.json()) as { error: { message: string } }).error };
  }

  it("unknown email → 404 with a readable message", async () => {
    expect(await errorOf(await post({ email: "nobody@ajaia.test", role: "viewer" }))).toMatchObject(
      { status: 404, message: "No user with that email" },
    );
  });

  it("sharing with yourself (the owner) → 400", async () => {
    expect(await errorOf(await post({ email: "owner@ajaia.test", role: "viewer" }))).toMatchObject({
      status: 400,
      message: "You already own this document",
    });
  });

  it("invalid role → 400", async () => {
    expect((await post({ email: "carol@ajaia.test", role: "owner" })).status).toBe(400);
  });

  it("removing the owner → 400; a non-uuid user id → 400", async () => {
    expect((await del(OWNER)).status).toBe(400);
    expect((await del("carol")).status).toBe(400);
    expect(removeShare).not.toHaveBeenCalled();
  });
});
