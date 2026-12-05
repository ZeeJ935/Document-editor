"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import type { SaveOutcome } from "@/lib/editor/save-queue";
import { useDocSession } from "./DocSession";

// Long enough for a normal save; short enough that a hung request doesn't trap the user.
const SAVE_WAIT_MS = 3000;

export function BackLink() {
  const router = useRouter();
  const { saveNow } = useDocSession();
  const [leaving, setLeaving] = useState(false);
  // A ref, not state: a fast double-click fires twice before React re-renders.
  const leavingRef = useRef(false);

  async function leave() {
    if (leavingRef.current) return;
    leavingRef.current = true;
    setLeaving(true);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const outcome = await Promise.race<SaveOutcome | "timeout">([
      saveNow(),
      new Promise((resolve) => {
        timer = setTimeout(() => resolve("timeout"), SAVE_WAIT_MS);
      }),
    ]);
    clearTimeout(timer);
    // "blocked": the server will never accept this edit, so staying can't save it either.
    if (
      outcome === "saved" ||
      outcome === "blocked" ||
      window.confirm("Your latest changes haven't been saved. Leave anyway?")
    ) {
      router.push("/");
    } else {
      leavingRef.current = false;
      setLeaving(false);
    }
  }

  return (
    <Link
      href="/"
      // onNavigate only fires for same-tab client navigation; Ctrl/Cmd-click still opens a new tab.
      onNavigate={(e) => {
        e.preventDefault();
        void leave();
      }}
      aria-busy={leaving}
      className="text-sm text-zinc-600 hover:underline focus-visible:outline-2 focus-visible:outline-blue-600 dark:text-zinc-400"
    >
      {leaving ? "Saving…" : "← All documents"}
    </Link>
  );
}
