import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSaveQueue, type SaveStatus, type SendResult } from "./save-queue";

// A send() whose responses the test resolves by hand, to simulate slow requests.
function controlledSend() {
  const calls: { content: string; resolve: (r: SendResult) => void }[] = [];
  const send = vi.fn(
    (content: string) =>
      new Promise<SendResult>((resolve) => {
        calls.push({ content, resolve });
      }),
  );
  return { send, calls };
}

function setup(delayMs = 800) {
  const { send, calls } = controlledSend();
  const statuses: SaveStatus["state"][] = [];
  const queue = createSaveQueue<string>({
    send,
    delayMs,
    onStatus: (s) => statuses.push(s.state),
  });
  return { queue, send, calls, statuses };
}

const settle = () => vi.advanceTimersByTimeAsync(0);

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("createSaveQueue", () => {
  it("debounces bursts of edits into one request with the latest content", async () => {
    const { queue, send, calls } = setup();
    queue.schedule("a");
    await vi.advanceTimersByTimeAsync(500);
    queue.schedule("ab");
    await vi.advanceTimersByTimeAsync(500);
    queue.schedule("abc");
    expect(send).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(800);
    expect(send).toHaveBeenCalledTimes(1);
    expect(calls[0].content).toBe("abc");
  });

  it("keeps one request in flight and sends only the latest edit made meanwhile", async () => {
    const { queue, send, calls, statuses } = setup();
    queue.schedule("v1");
    await vi.advanceTimersByTimeAsync(800);
    expect(send).toHaveBeenCalledTimes(1);

    queue.schedule("v2");
    queue.schedule("v3");
    await vi.advanceTimersByTimeAsync(800); // debounce elapses while v1 is still in flight
    expect(send).toHaveBeenCalledTimes(1);
    expect(queue.hasUnsavedChanges()).toBe(true);

    calls[0].resolve({ ok: true });
    await settle();
    expect(send).toHaveBeenCalledTimes(2);
    expect(calls[1].content).toBe("v3");

    calls[1].resolve({ ok: true });
    await settle();
    expect(statuses.at(-1)).toBe("saved");
    expect(queue.hasUnsavedChanges()).toBe(false);
  });

  it("keeps the content after a failure and resends it on retry", async () => {
    const { queue, send, calls, statuses } = setup();
    queue.schedule("draft");
    queue.flush();
    calls[0].resolve({ ok: false, message: "Server down" });
    await settle();

    expect(statuses.at(-1)).toBe("error");
    expect(queue.hasUnsavedChanges()).toBe(true);

    queue.retry();
    expect(send).toHaveBeenCalledTimes(2);
    expect(calls[1].content).toBe("draft");
    calls[1].resolve({ ok: true });
    await settle();
    expect(statuses.at(-1)).toBe("saved");
  });

  it("treats a thrown send (network failure) as an error, not a crash", async () => {
    const statuses: SaveStatus[] = [];
    const queue = createSaveQueue<string>({
      send: () => Promise.reject(new TypeError("Failed to fetch")),
      onStatus: (s) => statuses.push(s),
    });
    queue.schedule("x");
    queue.flush();
    await settle();
    expect(statuses.at(-1)).toEqual({ state: "error", message: expect.stringMatching(/network/i) });
    expect(queue.hasUnsavedChanges()).toBe(true);
  });

  it("flush sends immediately without waiting for the debounce", () => {
    const { queue, send } = setup();
    queue.schedule("now");
    queue.flush();
    expect(send).toHaveBeenCalledWith("now");
  });

  it("flush with nothing pending does nothing", () => {
    const { queue, send } = setup();
    queue.flush();
    expect(send).not.toHaveBeenCalled();
  });

  it("keeps the newer edit, not the failed one, when a save fails mid-typing", async () => {
    const { queue, send, calls } = setup();
    queue.schedule("old");
    queue.flush();
    queue.schedule("newer");
    calls[0].resolve({ ok: false, message: "boom" });
    await settle();
    queue.retry();
    expect(send).toHaveBeenLastCalledWith("newer");
  });

  it("still sends a waiting edit after dispose() (unmount during a save)", async () => {
    const { queue, send, calls } = setup();
    queue.schedule("v1");
    queue.flush();
    queue.schedule("v2");
    queue.flush(); // unmount: flush is a no-op while in flight...
    queue.dispose(); // ...and dispose clears the debounce timer
    calls[0].resolve({ ok: true });
    await settle();
    expect(send).toHaveBeenCalledTimes(2);
    expect(calls[1].content).toBe("v2");
  });

  it("keeps showing 'saving' when an edit arrives during a save", () => {
    const { queue, statuses } = setup();
    queue.schedule("a");
    queue.flush();
    queue.schedule("b");
    expect(statuses.at(-1)).toBe("saving");
  });

  describe("fatal failures (access changed)", () => {
    it("stops for good: no resend on later edits, nothing reported as unsaved", async () => {
      const { queue, send, calls, statuses } = setup();
      queue.schedule("edit");
      queue.flush();
      calls[0].resolve({ ok: false, blocked: "view-only", message: "view-only" });
      await settle();
      expect(statuses.at(-1)).toBe("blocked");

      queue.schedule("another keystroke");
      await vi.advanceTimersByTimeAsync(5000);
      queue.flush();
      queue.retry();
      expect(send).toHaveBeenCalledTimes(1);
      expect(queue.hasUnsavedChanges()).toBe(false);
      expect(statuses.at(-1)).toBe("blocked");
    });

    it("drops an edit made while the rejected save was in flight", async () => {
      const { queue, send, calls } = setup();
      queue.schedule("a");
      queue.flush();
      queue.schedule("ab");
      calls[0].resolve({ ok: false, blocked: "no-access", message: "removed" });
      await vi.advanceTimersByTimeAsync(5000);
      expect(send).toHaveBeenCalledTimes(1);
    });
  });

  describe("saveNow", () => {
    it("resolves 'saved' immediately when nothing is pending", async () => {
      const { queue, send } = setup();
      await expect(queue.saveNow()).resolves.toBe("saved");
      expect(send).not.toHaveBeenCalled();
    });

    it("flushes the debounced edit and resolves 'saved' once it is stored", async () => {
      const { queue, calls } = setup();
      queue.schedule("draft");
      const done = queue.saveNow();
      expect(calls).toHaveLength(1);
      calls[0].resolve({ ok: true });
      await expect(done).resolves.toBe("saved");
    });

    it("waits for an edit made during the in-flight save too", async () => {
      const { queue, calls } = setup();
      queue.schedule("v1");
      queue.flush();
      queue.schedule("v2");
      const done = queue.saveNow();
      calls[0].resolve({ ok: true });
      await settle();
      expect(calls[1].content).toBe("v2");
      calls[1].resolve({ ok: true });
      await expect(done).resolves.toBe("saved");
    });

    it("resolves 'failed' when the save errors and keeps the edit", async () => {
      const { queue, calls } = setup();
      queue.schedule("draft");
      const done = queue.saveNow();
      calls[0].resolve({ ok: false, message: "Server down" });
      await expect(done).resolves.toBe("failed");
      expect(queue.hasUnsavedChanges()).toBe(true);
    });

    it("resolves 'blocked' on a fatal failure and afterwards", async () => {
      const { queue, calls } = setup();
      queue.schedule("draft");
      const done = queue.saveNow();
      calls[0].resolve({ ok: false, blocked: "no-access", message: "removed" });
      await expect(done).resolves.toBe("blocked");
      await expect(queue.saveNow()).resolves.toBe("blocked");
    });
  });

  it("dispose() settles a pending saveNow() so nothing waits forever", async () => {
    const { queue } = setup();
    queue.schedule("draft");
    queue.flush();
    const done = queue.saveNow();
    queue.dispose();
    await expect(done).resolves.toBe("failed");
  });

  it("discard() drops the pending edit so a later flush sends nothing", async () => {
    const { queue, send } = setup();
    queue.schedule("unwanted");
    queue.discard();
    queue.flush();
    await vi.advanceTimersByTimeAsync(2000);
    expect(send).not.toHaveBeenCalled();
    expect(queue.hasUnsavedChanges()).toBe(false);
  });
});
