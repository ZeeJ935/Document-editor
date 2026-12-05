import { getSchema } from "@tiptap/core";
import { Node, type Schema } from "@tiptap/pm/model";
import { editorExtensions } from "./extensions";

// Built once from the same extension list the editor uses, so the server accepts exactly the
// documents the editor can produce (unknown nodes/marks or invalid nesting are rejected).
// Lazy: lib/validation (imported client-side for titleSchema) shouldn't build it at module load.
let schema: Schema | null = null;

export function isValidDocContent(json: unknown): boolean {
  try {
    // fromJSON throws on unknown node/mark types; check() catches invalid nesting it lets through.
    schema ??= getSchema(editorExtensions);
    Node.fromJSON(schema, json).check();
    return true;
  } catch {
    return false;
  }
}
