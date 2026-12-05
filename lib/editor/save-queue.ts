// Framework-free autosave core so the tricky part (debounce + one request in flight + keep the
// latest edit) is unit-testable without React or a browser.

export type SaveStatus =
  | { state: "idle" }
  | { state: "pending" }
  | { state: "saving" }
  | { state: "saved"; savedAt: Date }
  | { state: "error"; message: string };

export type SendResult = { ok: true } | { ok: false; message: string };

export type SaveQueue<T> = {
  /** Record an edit; it is sent after `delayMs` of quiet. */
  schedule: (content: T) => void;
  /** Send the pending edit now (blur, retry, leaving the page). */
  flush: () => void;
  retry: () => void;
  hasUnsavedChanges: () => boolean;
  dispose: () => void;
};

export function createSaveQueue<T>({
  send,
  onStatus,
  delayMs = 800,
}: {
  send: (content: T) => Promise<SendResult>;
  onStatus: (status: SaveStatus) => void;
  delayMs?: number;
}): SaveQueue<T> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let pending: { content: T } | null = null;
  let inFlight = false;

  function clearTimer() {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  }

  async function run() {
    if (!pending) return;
    const { content } = pending;
    pending = null;
    inFlight = true;
    onStatus({ state: "saving" });

    let result: SendResult;
    try {
      result = await send(content);
    } catch {
      result = { ok: false, message: "Network error. Check your connection." };
    }
    inFlight = false;

    if (!result.ok) {
      // Keep the failed content unless a newer edit already superseded it.
      pending ??= { content };
      onStatus({ state: "error", message: result.message });
      return;
    }
    if (!pending) {
      onStatus({ state: "saved", savedAt: new Date() });
    } else if (timer === null) {
      // An edit arrived mid-save and its debounce already elapsed (or a flush was requested).
      void run();
    } else {
      onStatus({ state: "pending" });
    }
  }

  function flush() {
    clearTimer();
    if (!inFlight) void run();
  }

  return {
    schedule(content) {
      pending = { content };
      clearTimer();
      timer = setTimeout(flush, delayMs);
      // While a request is in flight the UI keeps showing "Saving…".
      if (!inFlight) onStatus({ state: "pending" });
    },
    flush,
    retry: flush,
    hasUnsavedChanges: () => pending !== null || inFlight,
    dispose: clearTimer,
  };
}
