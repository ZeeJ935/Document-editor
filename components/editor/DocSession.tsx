"use client";

import { createContext, useContext, type ReactNode } from "react";
import { useAutosave } from "./useAutosave";

type DocSession = ReturnType<typeof useAutosave>;

const DocSessionContext = createContext<DocSession | null>(null);

// Owns the autosave queue for the open document so siblings of the editor (the back link) can
// wait for pending edits to save before leaving.
export function DocSessionProvider({ docId, children }: { docId: string; children: ReactNode }) {
  const session = useAutosave(docId);
  return <DocSessionContext value={session}>{children}</DocSessionContext>;
}

export function useDocSession(): DocSession {
  const session = useContext(DocSessionContext);
  if (!session) throw new Error("useDocSession must be used inside <DocSessionProvider>");
  return session;
}
