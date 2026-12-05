// Client-safe import rules, shared by the upload button (instant feedback) and the server
// (the real check). Only list types that are actually shipped (PLAN.md §5).

export const MAX_IMPORT_BYTES = 2 * 1024 * 1024;
export const IMPORT_EXTENSIONS = [".txt", ".md", ".markdown", ".docx"] as const;
export const IMPORT_ACCEPT = IMPORT_EXTENSIONS.join(",");
export const IMPORT_HELP_TEXT =
  "Supports .txt, .md and .docx up to 2 MB. Headings, lists and basic formatting are kept; images and tables are not.";

export type ImportErrorCode = "VALIDATION_ERROR" | "PAYLOAD_TOO_LARGE" | "UNSUPPORTED_FILE";
export type ImportProblem = { code: ImportErrorCode; message: string };

export const IMPORT_STATUS: Record<ImportErrorCode, number> = {
  VALIDATION_ERROR: 400,
  PAYLOAD_TOO_LARGE: 413,
  UNSUPPORTED_FILE: 415,
};

/** Last path segment; browsers send bare names, but old IE/Edge sent full Windows paths. */
export function baseName(filename: string): string {
  return filename.split(/[\\/]/).pop() ?? "";
}

/** Lower-cased extension including the dot, or "" when there is none. */
export function extensionOf(filename: string): string {
  const base = baseName(filename);
  const dot = base.lastIndexOf(".");
  return dot > 0 ? base.slice(dot).toLowerCase() : "";
}

/** Checks that need only the name and size, in §5 order: type, then size, then emptiness. */
export function checkImportFile(filename: string, size: number): ImportProblem | null {
  if (!(IMPORT_EXTENSIONS as readonly string[]).includes(extensionOf(filename))) {
    return { code: "UNSUPPORTED_FILE", message: "Unsupported file type. Use .txt, .md or .docx." };
  }
  if (size > MAX_IMPORT_BYTES) {
    return { code: "PAYLOAD_TOO_LARGE", message: "File is too large. The limit is 2 MB." };
  }
  if (size === 0) {
    return { code: "VALIDATION_ERROR", message: "The file is empty." };
  }
  return null;
}
