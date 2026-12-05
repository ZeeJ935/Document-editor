// Framework-free autosave core so the tricky part (debounce + one request in flight + keep the
// latest edit) is unit-testable without React or a browser.

export type SaveStatus =
  | { state: "idle" }
  | { state: "pending" }
  | { state: "saving" }
  | { state: "saved"; savedAt: Date }
  | { state: "error"; message: string }
  // Terminal: the server says this user can no longer save (access changed, signed out).
  | { state: "blocked"; message: string; reason: BlockReason };

export type BlockReason = "signed-out" | "view-only" | "no-access";

/** A `blocked` failure can never succeed by retrying, so the queue stops instead of looping. */
export type SendResult = { ok: true } | { ok: false; message: string; blocked?: BlockReason };

export type SaveOutcome = "saved" | "failed" | "blocked";

export type SaveQueue<T> = {
  /** Record an edit; it is sent after `delayMs` of quiet. */
  schedule: (content: T) => void;
  /** Send the pending edit now (blur, retry, leaving the page). */
  flush: () => void;
  retry: () => void;
  /** Flush and resolve once nothing is pending or in flight (or the save failed). */
  saveNow: () => Promise<SaveOutcome>;
  hasUnsavedChanges: () => boolean;
  /** Drop the pending edit (the user chose to leave without it); an in-flight save still ends. */
  discard: () => void;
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
  let blocked = false;
  let waiters: ((outcome: SaveOutcome) => void)[] = [];

  function clearTimer() {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  }

  function settle(outcome: SaveOutcome) {
    const toResolve = waiters;
    waiters = [];
    for (const resolve of toResolve) resolve(outcome);
  }

  async function run() {
    if (!pending || blocked) return;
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

    if (!result.ok && result.blocked) {
      // Nothing typed from here on can be saved; drop it rather than retrying on every keystroke.
      blocked = true;
      pending = null;
      clearTimer();
      onStatus({ state: "blocked", message: result.message, reason: result.blocked });
      settle("blocked");
      return;
    }
    if (!result.ok) {
      // Keep the failed content unless a newer edit already superseded it.
      pending ??= { content };
      onStatus({ state: "error", message: result.message });
      settle("failed");
      return;
    }
    if (!pending) {
      onStatus({ state: "saved", savedAt: new Date() });
      settle("saved");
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
      if (blocked) return;
      pending = { content };
      clearTimer();
      timer = setTimeout(flush, delayMs);
      // While a request is in flight the UI keeps showing "Saving…".
      if (!inFlight) onStatus({ state: "pending" });
    },
    flush,
    retry: flush,
    saveNow() {
      if (blocked) return Promise.resolve("blocked");
      if (!pending && !inFlight) return Promise.resolve("saved");
      const done = new Promise<SaveOutcome>((resolve) => waiters.push(resolve));
      flush();
      return done;
    },
    hasUnsavedChanges: () => !blocked && (pending !== null || inFlight),
    discard() {
      clearTimer();
      pending = null;
    },
    dispose() {
      clearTimer();
      // Nobody is left to wait for an unmounted editor's save; don't leave promises hanging.
      settle("failed");
    },
  };
}
