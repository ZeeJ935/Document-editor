import { describe, expect, it } from "vitest";
import { idParamSchema, shareInputSchema, titleSchema, updateDocumentSchema } from "./validation";

describe("titleSchema", () => {
  it("trims whitespace", () => {
    expect(titleSchema.parse("  Plan  ")).toBe("Plan");
  });

  it("rejects empty and whitespace-only titles", () => {
    expect(titleSchema.safeParse("").success).toBe(false);
    expect(titleSchema.safeParse("   ").success).toBe(false);
  });

  it("accepts 200 chars, rejects 201", () => {
    expect(titleSchema.safeParse("a".repeat(200)).success).toBe(true);
    expect(titleSchema.safeParse("a".repeat(201)).success).toBe(false);
  });
});

describe("updateDocumentSchema", () => {
  it("rejects an empty update", () => {
    expect(updateDocumentSchema.safeParse({}).success).toBe(false);
  });

  it("accepts a title-only or content-only update", () => {
    expect(updateDocumentSchema.safeParse({ title: "New" }).success).toBe(true);
    const content = { type: "doc", content: [{ type: "paragraph" }] };
    expect(updateDocumentSchema.safeParse({ content }).success).toBe(true);
  });

  it("rejects content that is not a Tiptap doc", () => {
    expect(updateDocumentSchema.safeParse({ content: { type: "paragraph" } }).success).toBe(false);
    expect(updateDocumentSchema.safeParse({ content: "<p>html</p>" }).success).toBe(false);
  });

  it("rejects content the editor schema doesn't support", () => {
    const content = { type: "doc", content: [{ type: "table" }] };
    const result = updateDocumentSchema.safeParse({ content });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe("Content contains unsupported formatting");
  });

  it("keeps nested content intact", () => {
    const content = {
      type: "doc",
      content: [
        { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Hi" }] },
        { type: "paragraph", content: [{ type: "text", text: "b", marks: [{ type: "bold" }] }] },
      ],
    };
    expect(updateDocumentSchema.parse({ content }).content).toEqual(content);
  });
});

describe("shareInputSchema", () => {
  it("normalises email case and whitespace", () => {
    expect(shareInputSchema.parse({ email: "  Bob@Ajaia.TEST ", role: "editor" }).email).toBe(
      "bob@ajaia.test",
    );
  });

  it("rejects a bad email or role", () => {
    expect(shareInputSchema.safeParse({ email: "not-an-email", role: "viewer" }).success).toBe(
      false,
    );
    expect(shareInputSchema.safeParse({ email: "bob@ajaia.test", role: "owner" }).success).toBe(
      false,
    );
  });
});

describe("idParamSchema", () => {
  it("rejects non-uuid ids", () => {
    expect(idParamSchema.safeParse({ id: "123" }).success).toBe(false);
  });
});
