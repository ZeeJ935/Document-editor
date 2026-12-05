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
    <div className="relative min-w-0">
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
        className="field-sizing-content max-w-full min-w-24 truncate rounded-md border border-transparent bg-transparent px-1.5 py-0.5 text-base font-semibold transition-colors hover:border-border focus:border-border focus:bg-surface focus-visible:outline-2 focus-visible:outline-accent-600 aria-invalid:border-red-500 aria-invalid:outline-red-600"
      />
      {error && (
        <p
          id={errorId}
          role="alert"
          className="absolute top-full left-0 z-30 mt-1 rounded-md bg-red-50 px-2 py-1 text-xs whitespace-nowrap text-red-700 shadow-card"
        >
          {error}
        </p>
      )}
      {saving && (
        <p className="absolute top-full left-1.5 mt-1 text-xs text-muted">Saving title…</p>
      )}
    </div>
  );
}
