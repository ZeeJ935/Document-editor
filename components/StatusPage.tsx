import type { ReactNode } from "react";

/** Shared layout for 404 / error screens: icon, short copy, one action. */
export function StatusPage({
  icon,
  title,
  body,
  action,
}: {
  icon: ReactNode;
  title: string;
  body: string;
  action: ReactNode;
}) {
  return (
    <main className="flex flex-1 items-center justify-center bg-subtle p-6">
      <div className="flex max-w-sm flex-col items-center text-center">
        <span className="flex size-12 items-center justify-center rounded-full border border-border bg-surface text-muted shadow-card">
          {icon}
        </span>
        <h1 className="mt-4 text-xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-1.5 text-fg-secondary">{body}</p>
        <div className="mt-6">{action}</div>
      </div>
    </main>
  );
}
