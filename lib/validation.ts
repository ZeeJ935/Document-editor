import type { JSONContent } from "@tiptap/react";
import { z } from "zod";
import { SHARE_ROLES } from "@/lib/access";
import { isValidDocContent } from "@/lib/editor/validate";

export const userIdSchema = z.uuid();

export const idParamSchema = z.object({ id: z.uuid({ message: "Invalid document id" }) });

export const titleSchema = z
  .string()
  .trim()
  .min(1, "Title cannot be empty")
  .max(200, "Title must be 200 characters or fewer");

// zod checks the root shape for a readable message; the nested tree is then checked against the
// real editor schema. looseObject keeps nested content/attrs intact instead of stripping keys.
export const docContentSchema = z
  .looseObject({
    type: z.literal("doc", { message: "Content must be a Tiptap document" }),
    content: z.array(z.unknown()).optional(),
  })
  .refine(isValidDocContent, { message: "Content contains unsupported formatting" })
  .transform((value) => value as JSONContent);

export const createDocumentSchema = z.object({
  title: titleSchema.optional(),
  content: docContentSchema.optional(),
});

export const updateDocumentSchema = z
  .object({
    title: titleSchema.optional(),
    content: docContentSchema.optional(),
  })
  .refine((v) => v.title !== undefined || v.content !== undefined, {
    message: "Provide a title or content to update",
  });

export const shareInputSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email({ message: "Enter a valid email address" })),
  role: z.enum(SHARE_ROLES, { message: "Role must be viewer or editor" }),
});

export const shareParamSchema = z.object({
  id: z.uuid({ message: "Invalid document id" }),
  userId: z.uuid({ message: "Invalid user id" }),
});
