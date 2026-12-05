"use client";

import type { JSONContent } from "@tiptap/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { apiErrorMessage } from "@/lib/api-client";
import {
  createSaveQueue,
  type SaveQueue,
  type SaveStatus,
  type SendResult,
} from "@/lib/editor/save-queue";

// Browsers reject keepalive requests whose body exceeds 64 KB; stay safely under it.
const KEEPALIVE_MAX_BYTES = 60 * 1024;

async function sendContent(docId: string, content: JSONContent): Promise<SendResult> {
  const body = JSON.stringify({ content });
  const res = await fetch(`/api/documents/${docId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body,
    // keepalive lets a save started during refresh/close finish after the page is gone.
    keepalive: new TextEncoder().encode(body).byteLength < KEEPALIVE_MAX_BYTES,
  });
  return res.ok ? { ok: true } : { ok: false, message: await apiErrorMessage(res) };
}

export function useAutosave(docId: string) {
  const [status, setStatus] = useState<SaveStatus>({ state: "idle" });
  const queueRef = useRef<SaveQueue<JSONContent> | null>(null);

  useEffect(() => {
    // A disposed queue may still finish a request; its status belongs to the old mount.
    let active = true;
    const queue = createSaveQueue<JSONContent>({
      send: (content) => sendContent(docId, content),
      onStatus: (s) => {
        if (active) setStatus(s);
      },
    });
    queueRef.current = queue;

    function onBeforeUnload(event: BeforeUnloadEvent) {
      if (!queue.hasUnsavedChanges()) return;
      // Start the save now (keepalive) in case the user confirms leaving, then ask them.
      queue.flush();
      event.preventDefault();
    }
    window.addEventListener("beforeunload", onBeforeUnload);

    return () => {
      active = false;
      window.removeEventListener("beforeunload", onBeforeUnload);
      // Client-side navigation away (e.g. the back link): don't drop the debounced edit.
      queue.flush();
      queue.dispose();
      queueRef.current = null;
    };
  }, [docId]);

  // Stable callbacks: the editor captures them once at creation.
  const schedule = useCallback((content: JSONContent) => queueRef.current?.schedule(content), []);
  const flush = useCallback(() => queueRef.current?.flush(), []);
  const retry = useCallback(() => queueRef.current?.retry(), []);

  return { status, schedule, flush, retry };
}
