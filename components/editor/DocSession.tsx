"use client";

import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import type { SaveOutcome } from "@/lib/editor/save-queue";
import { useAutosave } from "./useAutosave";

// Long enough for a normal save; short enough that a hung request doesn't trap the user.
const SAVE_WAIT_MS = 3000;

type LeaveGuard = {
  /** Save pending edits, ask if that fails; resolves true when it's OK to leave the editor. */
  confirmLeave: () => Promise<boolean>;
  /** Undo a confirmed leave whose navigation then failed (e.g. sign-out request errored). */
  cancelLeave: () => void;
  /** True while saving before leaving; the editor is read-only meanwhile. */
  leaving: boolean;
};

type DocSession = ReturnType<typeof useAutosave> & LeaveGuard;

const DocSessionContext = createContext<DocSession | null>(null);

// Owns the autosave queue for the open document and the single "leave the editor" guard that
// every exit (back link, header link, Switch user) goes through, so none of them drops an edit.
export function DocSessionProvider({ docId, children }: { docId: string; children: ReactNode }) {
  const autosave = useAutosave(docId);
  const { status, schedule, flush, retry, saveNow, discard } = autosave;
  const [leaving, setLeaving] = useState(false);
  // A ref, not state: a fast double-click (or two exits) fires twice before React re-renders.
  const leavingRef = useRef(false);

  const cancelLeave = useCallback(() => {
    leavingRef.current = false;
    setLeaving(false);
  }, []);

  const confirmLeave = useCallback(async (): Promise<boolean> => {
    if (leavingRef.current) return false;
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
    const ok =
      outcome === "saved" ||
      outcome === "blocked" ||
      window.confirm("Your latest changes haven't been saved. Leave anyway?");
    if (!ok) {
      cancelLeave();
    } else if (outcome !== "saved") {
      // The user accepted losing it; don't resend it on unmount (e.g. after sign-out → 401).
      discard();
    }
    return ok;
  }, [saveNow, discard, cancelLeave]);

  // Listed field by field: useAutosave returns a new object each render, which would defeat the memo.
  const value = useMemo(
    () => ({
      status,
      schedule,
      flush,
      retry,
      saveNow,
      discard,
      confirmLeave,
      cancelLeave,
      leaving,
    }),
    [status, schedule, flush, retry, saveNow, discard, confirmLeave, cancelLeave, leaving],
  );
  return <DocSessionContext value={value}>{children}</DocSessionContext>;
}

export function useDocSession(): DocSession {
  const session = useContext(DocSessionContext);
  if (!session) throw new Error("useDocSession must be used inside <DocSessionProvider>");
  return session;
}

/** null outside the editor, where leaving needs no guard (shared components like the header). */
export function useLeaveGuard(): LeaveGuard | null {
  return useContext(DocSessionContext);
}
