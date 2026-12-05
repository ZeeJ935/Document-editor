import type { JSONContent } from "@tiptap/core";
import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { buildSampleDocx } from "@/scripts/sample-docx";
import {
  fileToDocument,
  ImportError,
  MAX_DOCX_UNCOMPRESSED_BYTES,
  titleFromFilename,
} from "./convert";
import { checkImportFile, MAX_IMPORT_BYTES } from "./rules";

const bytes = (text: string) => new TextEncoder().encode(text);
const convert = (filename: string, text: string) =>
  fileToDocument({ filename, bytes: bytes(text) });

async function rejection(promise: Promise<unknown>): Promise<ImportError> {
  try {
    await promise;
  } catch (err) {
    if (err instanceof ImportError) return err;
    throw err;
  }
  throw new Error("expected an ImportError");
}

// Collects every node/mark type in the tree, to assert on structure without caring about order.
function typesIn(node: JSONContent, acc = new Set<string>()): Set<string> {
  if (node.type) acc.add(node.type);
  node.marks?.forEach((m) => acc.add(`mark:${m.type}`));
  node.content?.forEach((child) => typesIn(child, acc));
  return acc;
}

describe(".txt import", () => {
  it("splits paragraphs on blank lines and keeps single newlines as hard breaks", async () => {
    const { content } = await convert("notes.txt", "First line\nsecond line\n\n\nNext para\r\n");
    expect(content).toEqual({
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            { type: "text", text: "First line" },
            { type: "hardBreak" },
            { type: "text", text: "second line" },
          ],
        },
        { type: "paragraph", content: [{ type: "text", text: "Next para" }] },
      ],
    });
  });

  it("keeps HTML as literal text, never markup", async () => {
    const { content } = await convert("x.txt", "<b>bold?</b> <script>alert(1)</script>");
    expect(content.content?.[0]?.content).toEqual([
      { type: "text", text: "<b>bold?</b> <script>alert(1)</script>" },
    ]);
    expect(typesIn(content).has("mark:bold")).toBe(false);
  });
});

describe(".md import", () => {
  const md = [
    "# Title",
    "",
    "## Section",
    "",
    "Some **bold** and *italic* text.",
    "",
    "- one",
    "- two",
    "",
    "1. first",
    "2. second",
    "",
    "<script>alert('x')</script>",
    "",
    '<img src=x onerror="alert(1)">',
  ].join("\n");

  it("keeps headings, lists and inline formatting", async () => {
    const { content } = await convert("plan.md", md);
    const types = typesIn(content);
    for (const t of [
      "heading",
      "bulletList",
      "orderedList",
      "listItem",
      "mark:bold",
      "mark:italic",
    ]) {
      expect(types.has(t)).toBe(true);
    }
    expect(content.content?.[0]).toMatchObject({ type: "heading", attrs: { level: 1 } });
    expect(content.content?.[1]).toMatchObject({ type: "heading", attrs: { level: 2 } });
  });

  it("drops <script> and other unsupported HTML entirely", async () => {
    const json = JSON.stringify((await convert("plan.md", md)).content);
    expect(json).not.toMatch(/script|alert|onerror|img/i);
  });

  it("accepts the .markdown extension", async () => {
    const { content } = await convert("README.markdown", "**hi**");
    expect(typesIn(content).has("mark:bold")).toBe(true);
  });
});

describe(".docx import", () => {
  it("keeps headings, both list types, bold, italic and underline", async () => {
    const { title, content } = await fileToDocument({
      filename: "Sample.docx",
      bytes: await buildSampleDocx(),
    });
    expect(title).toBe("Sample");
    expect(content.content?.[0]).toMatchObject({
      type: "heading",
      attrs: { level: 1 },
      content: [{ type: "text", text: "Sample document" }],
    });
    const types = typesIn(content);
    for (const t of [
      "bulletList",
      "orderedList",
      "listItem",
      "mark:bold",
      "mark:italic",
      "mark:underline",
    ]) {
      expect(types.has(t)).toBe(true);
    }
    expect(content.content?.some((n) => n.type === "heading" && n.attrs?.level === 2)).toBe(true);
  });

  it("rejects a non-ZIP file renamed to .docx (magic-byte check)", async () => {
    const err = await rejection(convert("fake.docx", "just text, not a zip"));
    expect(err).toMatchObject({
      code: "VALIDATION_ERROR",
      message: expect.stringMatching(/valid \.docx/),
    });
  });

  it("rejects a ZIP that isn't a Word document", async () => {
    const zip = new JSZip();
    zip.file("hello.txt", "not word");
    const bytes = await zip.generateAsync({ type: "uint8array" });
    const err = await rejection(fileToDocument({ filename: "broken.docx", bytes }));
    expect(err.code).toBe("VALIDATION_ERROR");
  });
});

describe("rejections", () => {
  it("unsupported extension → UNSUPPORTED_FILE", async () => {
    expect((await rejection(convert("report.pdf", "%PDF-1.7"))).code).toBe("UNSUPPORTED_FILE");
    expect((await rejection(convert("no-extension", "text"))).code).toBe("UNSUPPORTED_FILE");
  });

  it("empty or whitespace-only file → VALIDATION_ERROR", async () => {
    expect((await rejection(convert("empty.txt", ""))).code).toBe("VALIDATION_ERROR");
    expect((await rejection(convert("blank.md", "  \n\n \t"))).code).toBe("VALIDATION_ERROR");
  });

  it("over 2 MB → PAYLOAD_TOO_LARGE (exactly 2 MB is allowed)", async () => {
    const big = new Uint8Array(MAX_IMPORT_BYTES + 1).fill(97);
    const err = await rejection(fileToDocument({ filename: "big.txt", bytes: big }));
    expect(err.code).toBe("PAYLOAD_TOO_LARGE");
    expect(checkImportFile("ok.txt", MAX_IMPORT_BYTES)).toBeNull();
  });

  it("under 2 MB but too big once converted → PAYLOAD_TOO_LARGE (so it stays saveable)", async () => {
    // ~1.2 MB of short lines: fine as a file, but each line becomes a JSON node.
    const text = "word word\n".repeat(120_000);
    expect(bytes(text).byteLength).toBeLessThan(MAX_IMPORT_BYTES);
    expect((await rejection(convert("long.txt", text))).code).toBe("PAYLOAD_TOO_LARGE");
  });

  it("checks type before size, so a huge .pdf reports the type", () => {
    expect(checkImportFile("huge.pdf", MAX_IMPORT_BYTES * 2)?.code).toBe("UNSUPPORTED_FILE");
  });
});

describe("hardening (review findings)", () => {
  const linkHrefs = (content: JSONContent): string[] => {
    const hrefs: string[] = [];
    (function walk(n: JSONContent) {
      n.marks?.forEach((m) => m.type === "link" && hrefs.push(String(m.attrs?.href)));
      n.content?.forEach(walk);
    })(content);
    return hrefs;
  };

  it("keeps https links but strips javascript:/data: hrefs (text stays)", async () => {
    const { content } = await convert(
      "links.md",
      "[ok](https://example.com) [bad](javascript:alert(1)) [worse](data:text/html,x)",
    );
    expect(linkHrefs(content)).toEqual(["https://example.com"]);
    expect(JSON.stringify(content)).toContain("bad");
    expect(JSON.stringify(content)).not.toMatch(/javascript:|data:text/);
  });

  it("rejects files with no importable text (script-only, image-only)", async () => {
    for (const md of ["<script>alert(1)</script>", "![chart](chart.png)"]) {
      const err = await rejection(convert("nothing.md", md));
      expect(err.code).toBe("VALIDATION_ERROR");
      expect(err.message).toMatch(/no text/);
    }
  });

  it("reads UTF-16 text with a BOM (Notepad 'Unicode') without NUL characters", async () => {
    const utf16 = new Uint8Array([
      0xff,
      0xfe,
      ...[..."Hi there"].flatMap((c) => [c.charCodeAt(0), 0]),
    ]);
    const { content } = await fileToDocument({ filename: "u16.txt", bytes: utf16 });
    expect(content.content?.[0]?.content).toEqual([{ type: "text", text: "Hi there" }]);
  });

  it("rejects binary data renamed to .txt instead of importing garbage", async () => {
    const binary = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0xff, 0xfe, 0xfd, 0x00, 0xc3]);
    binary[4] = 0xc0; // invalid UTF-8 lead byte, and no UTF-16 BOM at the start
    const err = await rejection(fileToDocument({ filename: "image.txt", bytes: binary }));
    expect(err).toMatchObject({
      code: "VALIDATION_ERROR",
      message: expect.stringMatching(/UTF-8/),
    });
  });

  it("strips NUL and other control characters from text (Postgres rejects NUL)", async () => {
    const { content } = await convert("nul.txt", "a\u0000b\u0007c");
    expect(content.content?.[0]?.content).toEqual([{ type: "text", text: "abc" }]);
  });

  it("rejects a .docx that expands past the limit (zip bomb), measured not trusted", async () => {
    const zip = new JSZip();
    zip.file("word/document.xml", new Uint8Array(MAX_DOCX_UNCOMPRESSED_BYTES + 1024));
    const bytes = await zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
    expect(bytes.byteLength).toBeLessThan(MAX_IMPORT_BYTES); // small on disk...
    const err = await rejection(fileToDocument({ filename: "bomb.docx", bytes }));
    expect(err.code).toBe("PAYLOAD_TOO_LARGE"); // ...but refused before mammoth inflates it
  });
});

describe("titleFromFilename", () => {
  it("drops control characters from a crafted filename", () => {
    expect(titleFromFilename("re\u0000port\u0007.txt")).toBe("report");
  });

  it("strips the extension and any path, and trims", () => {
    expect(titleFromFilename("  Meeting notes .md")).toBe("Meeting notes");
    expect(titleFromFilename("C:\\docs\\plan.v2.txt")).toBe("plan.v2");
  });

  it("caps at 200 characters and falls back when empty", () => {
    expect(titleFromFilename(`${"a".repeat(250)}.txt`)).toHaveLength(200);
    expect(titleFromFilename("   .txt")).toBe("Untitled document");
  });
});
