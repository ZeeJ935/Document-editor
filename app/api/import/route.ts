import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { createDocument } from "@/lib/documents";
import { BadRequestError, handle, jsonError } from "@/lib/http";
import { fileToDocument, ImportError } from "@/lib/import/convert";
import { checkImportFile, IMPORT_STATUS, MAX_IMPORT_BYTES } from "@/lib/import/rules";

// Room for multipart boundaries and part headers around a file right at the limit.
const MULTIPART_OVERHEAD = 64 * 1024;

const importFormSchema = z.object({
  file: z.instanceof(File, { message: "Choose a file to import" }),
});

export const POST = handle(async (req: Request) => {
  const user = await requireUser();

  // formData() buffers the whole body, so refuse an obviously oversized upload before parsing it.
  // (Vercel also caps bodies at 4.5 MB; this protects self-hosted/local runs.)
  if (Number(req.headers.get("content-length") ?? 0) > MAX_IMPORT_BYTES + MULTIPART_OVERHEAD) {
    return jsonError("PAYLOAD_TOO_LARGE", "File is too large. The limit is 2 MB.", 413);
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    throw new BadRequestError("Upload the file as multipart form data");
  }
  const { file } = importFormSchema.parse({ file: form.get("file") });

  // Exact per-file checks (type, size, empty) before copying the bytes for conversion.
  const problem = checkImportFile(file.name, file.size);
  if (problem) return jsonError(problem.code, problem.message, IMPORT_STATUS[problem.code]);

  try {
    const { title, content } = await fileToDocument({
      filename: file.name,
      bytes: new Uint8Array(await file.arrayBuffer()),
    });
    const doc = await createDocument(user.id, title, content);
    return Response.json({ id: doc.id }, { status: 201 });
  } catch (err) {
    if (err instanceof ImportError) {
      return jsonError(err.code, err.message, IMPORT_STATUS[err.code]);
    }
    throw err;
  }
});
