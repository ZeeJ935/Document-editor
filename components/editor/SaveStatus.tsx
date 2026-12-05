"use client";

import { Check, CircleAlert, LoaderCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { formatRelativeTime } from "@/lib/format";
import { useDocSession } from "./DocSession";

const PILL = "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium";

/** Save state next to the title. Reads the doc session, so it can sit outside the editor. */
export function SaveStatus() {
  const { status, retry } = useDocSession();
  const [now, setNow] = useState(() => new Date());

  // Keep "Saved · 2 minutes ago" honest without re-rendering on every second.
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);

  let content: React.ReactNode;
  switch (status.state) {
    case "idle":
      content = (
        <span className={`${PILL} text-muted`}>
          <Check aria-hidden className="size-3.5" />
          All changes saved
        </span>
      );
      break;
    case "pending":
    case "saving":
      content = (
        <span className={`${PILL} text-muted`}>
          <LoaderCircle aria-hidden className="size-3.5 animate-spin motion-reduce:animate-none" />
          Saving…
        </span>
      );
      break;
    case "saved":
      content = (
        <span className={`${PILL} bg-green-50 text-green-800`}>
          <Check aria-hidden className="size-3.5" />
          Saved
          <span className="hidden font-normal sm:inline">
            {/* `now` may predate a save that just happened; never show "in 2 minutes". */}·{" "}
            {formatRelativeTime(status.savedAt, now < status.savedAt ? status.savedAt : now)}
          </span>
        </span>
      );
      break;
    case "blocked":
      // Explained by the banner above the editor; no Retry, since retrying can't succeed.
      content = (
        <span className={`${PILL} bg-red-50 text-red-700`}>
          <CircleAlert aria-hidden className="size-3.5" />
          Not saved
        </span>
      );
      break;
    case "error":
      content = (
        <span className={`${PILL} bg-red-50 text-red-700`} title={status.message}>
          <CircleAlert aria-hidden className="size-3.5" />
          <span className="max-w-72 truncate">Couldn&apos;t save — {status.message}</span>
          <span aria-hidden>·</span>
          <button
            type="button"
            onClick={retry}
            className="rounded font-semibold underline-offset-2 hover:underline"
          >
            Retry
          </button>
        </span>
      );
      break;
  }

  return (
    <div role="status" aria-live="polite" className="shrink-0">
      {content}
    </div>
  );
}
