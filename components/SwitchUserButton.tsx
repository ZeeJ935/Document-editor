"use client";

import { unstable_rethrow } from "next/navigation";
import { useState } from "react";
import { useLeaveGuard } from "@/components/editor/DocSession";
import { signOutAction } from "@/lib/auth/actions";

export function SwitchUserButton() {
  const guard = useLeaveGuard();
  const [error, setError] = useState<string | null>(null);

  return (
    <form
      // Save before signing out: once the cookie is cleared, the editor's save would get a 401.
      action={async () => {
        setError(null);
        if (guard && !(await guard.confirmLeave())) return;
        try {
          await signOutAction();
        } catch (err) {
          // The redirect to /login is a framework control-flow throw: let Next handle it.
          unstable_rethrow(err);
          guard?.cancelLeave();
          setError("Couldn't switch user. Check your connection and try again.");
        }
      }}
      className="flex items-center gap-2"
    >
      <button
        type="submit"
        disabled={guard?.leaving}
        className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-60 dark:border-zinc-700 dark:hover:bg-zinc-900"
      >
        {guard?.leaving ? "Saving…" : "Switch user"}
      </button>
      {error && (
        <span role="alert" className="text-xs text-red-600 dark:text-red-400">
          {error}
        </span>
      )}
    </form>
  );
}
