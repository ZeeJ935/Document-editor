"use client";

import { useEffect, useState } from "react";
import type { SaveStatus as Status } from "@/lib/editor/save-queue";
import { formatRelativeTime } from "@/lib/format";

export function SaveStatus({ status, onRetry }: { status: Status; onRetry: () => void }) {
  const [now, setNow] = useState(() => new Date());

  // Keep "Saved · 2 minutes ago" honest without re-rendering on every second.
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);

  let content: React.ReactNode;
  switch (status.state) {
    case "idle":
      content = <span className="text-zinc-500 dark:text-zinc-400">All changes saved</span>;
      break;
    case "pending":
    case "saving":
      content = <span className="text-zinc-500 dark:text-zinc-400">Saving…</span>;
      break;
    case "saved":
      content = (
        <span className="text-zinc-500 dark:text-zinc-400">
          {/* `now` may predate a save that just happened; never show "in 2 minutes". */}
          Saved · {formatRelativeTime(status.savedAt, now < status.savedAt ? status.savedAt : now)}
        </span>
      );
      break;
    case "blocked":
      // Explained by the banner above the editor; no Retry, since retrying can't succeed.
      content = <span className="text-red-600 dark:text-red-400">Not saved</span>;
      break;
    case "error":
      content = (
        <span
          className="flex items-center gap-2 text-red-600 dark:text-red-400"
          title={status.message}
        >
          Couldn&apos;t save — {status.message}
          <button
            type="button"
            onClick={onRetry}
            className="rounded px-1.5 py-0.5 font-medium underline hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 dark:hover:bg-red-950"
          >
            Retry
          </button>
        </span>
      );
      break;
  }

  return (
    <div role="status" aria-live="polite" className="text-sm">
      {content}
    </div>
  );
}
