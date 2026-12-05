"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ComponentProps, ReactNode } from "react";
import { useLeaveGuard } from "@/components/editor/DocSession";

type Props = Omit<ComponentProps<typeof Link>, "href" | "onNavigate"> & {
  href: string;
  /** Shown while pending edits are being saved before leaving. */
  busyLabel?: ReactNode;
};

// A Link that, inside the editor, saves pending edits (or asks) before navigating. Outside the
// editor it is a plain Link. onNavigate only fires for same-tab client navigation, so
// Ctrl/Cmd-click still opens a new tab without waiting.
export function GuardedLink({ href, busyLabel, children, ...rest }: Props) {
  const router = useRouter();
  const guard = useLeaveGuard();

  return (
    <Link
      {...rest}
      href={href}
      aria-busy={guard?.leaving || undefined}
      onNavigate={(e) => {
        if (!guard) return;
        e.preventDefault();
        void guard.confirmLeave().then((ok) => {
          if (ok) router.push(href);
        });
      }}
    >
      {guard?.leaving && busyLabel ? busyLabel : children}
    </Link>
  );
}
