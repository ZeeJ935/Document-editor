"use client";

import { LogOut } from "lucide-react";
import { unstable_rethrow } from "next/navigation";
import { toast } from "sonner";
import { useLeaveGuard } from "@/components/editor/DocSession";
import { signOutAction } from "@/lib/auth/actions";
import { menuItemClass } from "./ui/Menu";

export function SwitchUserButton() {
  const guard = useLeaveGuard();

  return (
    <form
      // Save before signing out: once the cookie is cleared, the editor's save would get a 401.
      action={async () => {
        if (guard && !(await guard.confirmLeave())) return;
        try {
          await signOutAction();
        } catch (err) {
          // The redirect to /login is a framework control-flow throw: let Next handle it.
          unstable_rethrow(err);
          guard?.cancelLeave();
          // A toast, not inline: the menu holding this button may already be closed.
          toast.error("Couldn't switch user. Check your connection and try again.");
        }
      }}
    >
      <button type="submit" disabled={guard?.leaving} className={menuItemClass}>
        <LogOut aria-hidden className="size-4 text-muted" />
        {guard?.leaving ? "Saving…" : "Switch user"}
      </button>
    </form>
  );
}
