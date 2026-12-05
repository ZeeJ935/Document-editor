// File → Tiptap JSON. Server-side (happy-dom via @tiptap/html/server), but free of DB/auth so it
// is unit-tested directly. Imported docs go through the same editor schema as typed ones.
import type { JSONContent } from "@tiptap/core";
import { generateJSON } from "@tiptap/html/server";
import mammoth from "mammoth";
import { marked } from "marked";
import { editorExtensions } from "@/lib/editor/extensions";
import { MAX_JSON_BYTES } from "@/lib/http";
import { isValidDocContent } from "@/lib/editor/validate";
import { titleSchema } from "@/lib/validation";
import { baseName, checkImportFile, extensionOf, type ImportErrorCode } from "./rules";
import { measureZip } from "./zip";

export class ImportError extends Error {
  constructor(
    readonly code: ImportErrorCode,
    message: string,
  ) {
    super(message);
  }
}

const FALLBACK_TITLE = "Untitled document";
// The 2 MB cap is on the compressed .docx; this caps what it may expand to (zip-bomb guard).
export const MAX_DOCX_UNCOMPRESSED_BYTES = 20 * 1024 * 1024;
// Converted JSON is larger than the source text, and every later autosave goes through the
// 1 MB request cap. Leave headroom for the request wrapper and the user's own edits, so an
// imported doc can always be saved.
export const MAX_IMPORTED_CONTENT_BYTES = MAX_JSON_BYTES - 128 * 1024;

// Postgres text/jsonb reject NUL, and other control characters have no place in text.
// (\t, \n and \r are kept; the caller normalises line endings.)
const CONTROL_CHARS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;

export function titleFromFilename(filename: string): string {
  const base = baseName(filename)
    .replace(CONTROL_CHARS, "")
    .replace(/[\t\r\n]/g, " ");
  const ext = extensionOf(base);
  const raw = (ext ? base.slice(0, -ext.length) : base).slice(0, 200);
  // Same rules as a typed rename, so imported titles can't drift from them.
  const parsed = titleSchema.safeParse(raw);
  return parsed.success ? parsed.data : FALLBACK_TITLE;
}

/** UTF-8 (strict) or UTF-16 with a BOM — what Notepad's "Unicode" option writes. */
export function decodeText(bytes: Uint8Array): string {
  let encoding = "utf-8";
  if (bytes[0] === 0xff && bytes[1] === 0xfe) encoding = "utf-16le";
  else if (bytes[0] === 0xfe && bytes[1] === 0xff) encoding = "utf-16be";
  let text: string;
  try {
    // Decoders strip the BOM; fatal turns binary junk into an error, not U+FFFD soup.
    text = new TextDecoder(encoding, { fatal: true }).decode(bytes);
  } catch {
    throw new ImportError(
      "VALIDATION_ERROR",
      "This file isn't readable text. Save it as UTF-8 and try again.",
    );
  }
  return text.replace(/\r\n?/g, "\n").replace(CONTROL_CHARS, "");
}

// Built as JSON, never as HTML: file text only ever becomes text nodes, so markup in a .txt
// stays literal and there is no escaping step to get wrong.
export function textToDoc(text: string): JSONContent {
  const paragraphs = text
    .split(/\n[ \t]*\n/)
    .map((block) => block.replace(/^\n+|\n+$/g, ""))
    .filter((block) => block.trim() !== "");

  return {
    type: "doc",
    content: paragraphs.map((block) => {
      const content: JSONContent[] = [];
      block.split("\n").forEach((line, i) => {
        if (i > 0) content.push({ type: "hardBreak" });
        if (line) content.push({ type: "text", text: line });
      });
      return { type: "paragraph", content };
    }),
  };
}

export function markdownToDoc(markdown: string): JSONContent {
  const html = marked.parse(markdown, { async: false });
  // The schema drops anything the editor doesn't support (<script>, <img>, tables), and the Link
  // extension refuses javascript:/data: hrefs.
  return generateJSON(html, editorExtensions) as JSONContent;
}

export async function docxToDoc(bytes: Uint8Array): Promise<JSONContent> {
  // A .docx is a ZIP; anything else renamed to .docx is rejected before mammoth sees it.
  const size = measureZip(bytes, MAX_DOCX_UNCOMPRESSED_BYTES);
  if (size === null) {
    throw new ImportError("VALIDATION_ERROR", "This file isn't a valid .docx document.");
  }
  if (size === "too-large") {
    throw new ImportError("PAYLOAD_TOO_LARGE", "This .docx expands to too much content to import.");
  }
  let html: string;
  try {
    ({ value: html } = await mammoth.convertToHtml(
      { buffer: Buffer.from(bytes) },
      {
        // mammoth drops underline by default; map it so it survives like bold/italic do.
        styleMap: ["u => u"],
        // The schema has no image node; skip base64-encoding images only to throw them away.
        convertImage: mammoth.images.imgElement(async () => ({ src: "" })),
      },
    ));
  } catch {
    throw new ImportError("VALIDATION_ERROR", "This .docx file couldn't be read. Is it damaged?");
  }
  return generateJSON(html, editorExtensions) as JSONContent;
}

async function convertByType(filename: string, bytes: Uint8Array): Promise<JSONContent> {
  const ext = extensionOf(filename);
  if (ext === ".docx") return docxToDoc(bytes);
  const text = decodeText(bytes);
  if (text.trim() === "") throw new ImportError("VALIDATION_ERROR", "The file is empty.");
  return ext === ".txt" ? textToDoc(text) : markdownToDoc(text);
}

// generateJSON always returns at least an empty paragraph, so "has blocks" isn't enough.
function hasReadableText(node: JSONContent): boolean {
  if (node.type === "text") return (node.text ?? "").trim() !== "";
  return node.content?.some(hasReadableText) ?? false;
}

export async function fileToDocument({
  filename,
  bytes,
}: {
  filename: string;
  bytes: Uint8Array;
}): Promise<{ title: string; content: JSONContent }> {
  const problem = checkImportFile(filename, bytes.byteLength);
  if (problem) throw new ImportError(problem.code, problem.message);

  const content = await convertByType(filename, bytes);

  if (!hasReadableText(content)) {
    throw new ImportError(
      "VALIDATION_ERROR",
      "The file has no text that can be imported (images and tables aren't supported).",
    );
  }
  if (!isValidDocContent(content)) {
    throw new ImportError("VALIDATION_ERROR", "The file couldn't be converted to a document.");
  }
  if (Buffer.byteLength(JSON.stringify(content)) > MAX_IMPORTED_CONTENT_BYTES) {
    throw new ImportError(
      "PAYLOAD_TOO_LARGE",
      "This file has too much content to edit here. Try splitting it into smaller files.",
    );
  }
  return { title: titleFromFilename(filename), content };
}
