import { describe, expect, it } from "vitest";
import { isValidDocContent } from "./validate";

describe("isValidDocContent", () => {
  it("accepts a document using every supported block and mark", () => {
    const doc = {
      type: "doc",
      content: [
        { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Title" }] },
        {
          type: "paragraph",
          content: [
            { type: "text", text: "bold ", marks: [{ type: "bold" }] },
            {
              type: "text",
              text: "italic underline",
              marks: [{ type: "italic" }, { type: "underline" }],
            },
          ],
        },
        {
          type: "bulletList",
          content: [
            {
              type: "listItem",
              content: [{ type: "paragraph", content: [{ type: "text", text: "a" }] }],
            },
          ],
        },
        {
          type: "orderedList",
          content: [
            {
              type: "listItem",
              content: [{ type: "paragraph", content: [{ type: "text", text: "1" }] }],
            },
          ],
        },
      ],
    };
    expect(isValidDocContent(doc)).toBe(true);
  });

  it("rejects an unknown node type", () => {
    const doc = { type: "doc", content: [{ type: "image", attrs: { src: "x.png" } }] };
    expect(isValidDocContent(doc)).toBe(false);
  });

  it("rejects an unknown mark", () => {
    const doc = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [{ type: "text", text: "hi", marks: [{ type: "highlight" }] }],
        },
      ],
    };
    expect(isValidDocContent(doc)).toBe(false);
  });

  it("rejects invalid nesting that only check() catches", () => {
    const doc = {
      type: "doc",
      content: [{ type: "listItem", content: [{ type: "paragraph" }] }],
    };
    expect(isValidDocContent(doc)).toBe(false);
  });

  it("rejects an empty doc (the schema requires at least one block)", () => {
    expect(isValidDocContent({ type: "doc", content: [] })).toBe(false);
  });
});
