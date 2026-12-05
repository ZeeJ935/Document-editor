"use client";

import { Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { apiErrorMessage } from "@/lib/api-client";
import { checkImportFile, IMPORT_ACCEPT, IMPORT_HELP_TEXT } from "@/lib/import/rules";
import { buttonClass } from "./ui/button";

const importResponse = z.object({ id: z.uuid() });

export const IMPORT_HELP_ID = "import-help";

/** Supported types, shown under the dashboard's button group (the Import button points to it). */
export function ImportHelp({ className = "" }: { className?: string }) {
  return (
    <p id={IMPORT_HELP_ID} className={`text-xs text-muted ${className}`}>
      {IMPORT_HELP_TEXT}
    </p>
  );
}

export function ImportButton({ variant = "secondary" }: { variant?: "primary" | "secondary" }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState(false);

  async function upload(file: File) {
    // Same rules as the server, for instant feedback; the server still checks everything.
    const problem = checkImportFile(file.name, file.size);
    if (problem) {
      toast.error(problem.message, { description: file.name });
      return;
    }
    setPending(true);
    const toastId = toast.loading(`Importing ${file.name}…`);
    try {
      const body = new FormData();
      body.append("file", file);
      const res = await fetch("/api/import", { method: "POST", body });
      if (!res.ok) {
        toast.error(await apiErrorMessage(res), { id: toastId, description: file.name });
        setPending(false);
        return;
      }
      const parsed = importResponse.safeParse(await res.json().catch(() => null));
      if (!parsed.success) {
        toast.error(
          "The import finished but the new document couldn't be opened. Check your documents list.",
          { id: toastId },
        );
        setPending(false);
        return;
      }
      toast.success(`Imported ${file.name}`, { id: toastId });
      // Stay "pending" through navigation so a second import can't start.
      router.push(`/docs/${parsed.data.id}`);
    } catch {
      toast.error("Network error. Check your connection and try again.", { id: toastId });
      setPending(false);
    }
  }

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept={IMPORT_ACCEPT}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          const file = e.target.files?.[0];
          // Reset so choosing the same file again (e.g. after fixing it) still fires onChange.
          e.target.value = "";
          if (file) void upload(file);
        }}
      />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={pending}
        aria-describedby={IMPORT_HELP_ID}
        aria-busy={pending}
        className={buttonClass(variant)}
      >
        <Upload aria-hidden className="size-4" />
        {pending ? "Importing…" : "Import file"}
      </button>
    </>
  );
}
