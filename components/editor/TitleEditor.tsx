"use client";

import { useId, useRef, useState } from "react";
import { apiErrorMessage } from "@/lib/api-client";
import { titleSchema } from "@/lib/validation";

export function TitleEditor({ docId, initialTitle }: { docId: string; initialTitle: string }) {
  const [saved, setSaved] = useState(initialTitle);
  const [value, setValue] = useState(initialTitle);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  // Escape blurs the input; this stops that blur from saving the value we just reverted.
  const cancelling = useRef(false);
  const errorId = useId();

  async function commit() {
    const parsed = titleSchema.safeParse(value);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Invalid title");
      return;
    }
    const title = parsed.data;
    setValue(title);
    setError(null);
    if (title === saved) return;

    // Optimistic: an Escape pressed while this request is in flight must revert to the title
    // being saved, not the one before it. Rolled back below if the save fails.
    const previous = saved;
    setSaved(title);
    setSaving(true);
    try {
      const res = await fetch(`/api/documents/${docId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title }),
      });
      if (!res.ok) {
        setSaved(previous);
        setError(await apiErrorMessage(res));
      }
    } catch {
      setSaved(previous);
      setError("Network error. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-w-0 flex-1">
      <input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            e.currentTarget.blur();
          } else if (e.key === "Escape") {
            cancelling.current = true;
            setValue(saved);
            setError(null);
            e.currentTarget.blur();
          }
        }}
        onBlur={() => {
          if (cancelling.current) {
            cancelling.current = false;
            return;
          }
          void commit();
        }}
        aria-label="Document title"
        aria-invalid={error !== null}
        aria-describedby={error ? errorId : undefined}
        aria-busy={saving}
        // One rename at a time, so a late failure can't roll back a newer success.
        readOnly={saving}
        className="-mx-1 w-full truncate rounded bg-transparent px-1 text-2xl font-semibold tracking-tight hover:bg-zinc-100 focus:bg-transparent focus-visible:outline-2 focus-visible:outline-blue-600 aria-invalid:outline-2 aria-invalid:outline-red-600 dark:hover:bg-zinc-900"
      />
      {error && (
        <p id={errorId} role="alert" className="mt-1 text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
      {saving && <p className="mt-1 text-xs text-zinc-500">Saving title…</p>}
    </div>
  );
}
