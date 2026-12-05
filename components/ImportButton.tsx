"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";
import { z } from "zod";
import { apiErrorMessage } from "@/lib/api-client";
import { checkImportFile, IMPORT_ACCEPT, IMPORT_HELP_TEXT } from "@/lib/import/rules";

const importResponse = z.object({ id: z.uuid() });

export function ImportButton() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const helpId = useId();
  const errorId = useId();

  async function upload(file: File) {
    // Same rules as the server, for instant feedback; the server still checks everything.
    const problem = checkImportFile(file.name, file.size);
    if (problem) {
      setError(problem.message);
      return;
    }
    setPending(true);
    setError(null);
    try {
      const body = new FormData();
      body.append("file", file);
      const res = await fetch("/api/import", { method: "POST", body });
      if (!res.ok) {
        setError(await apiErrorMessage(res));
        setPending(false);
        return;
      }
      const parsed = importResponse.safeParse(await res.json().catch(() => null));
      if (!parsed.success) {
        setError(
          "The import finished but the new document couldn't be opened. Check your documents list.",
        );
        setPending(false);
        return;
      }
      const { id } = parsed.data;
      // Stay "pending" through navigation so a second import can't start.
      router.push(`/docs/${id}`);
    } catch {
      setError("Network error. Check your connection and try again.");
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-1">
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
        aria-describedby={error ? `${helpId} ${errorId}` : helpId}
        aria-busy={pending}
        className="rounded-md border border-zinc-300 px-4 py-2 text-sm font-medium hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-60 dark:border-zinc-700 dark:hover:bg-zinc-900"
      >
        {pending ? "Importing…" : "Import file"}
      </button>
      <p id={helpId} className="max-w-xs text-xs text-zinc-500 dark:text-zinc-400">
        {IMPORT_HELP_TEXT}
      </p>
      {error && (
        <p id={errorId} role="alert" className="max-w-xs text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
