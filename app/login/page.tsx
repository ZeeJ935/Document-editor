import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import { Avatar } from "@/components/Avatar";
import { LogoMark } from "@/components/LogoMark";
import { signInAction } from "@/lib/auth/actions";
import { getCurrentUser } from "@/lib/auth/session";
import { listUsers } from "@/lib/users";

export const metadata: Metadata = { title: "Sign in · Ajaia Docs" };

// What each seeded account can do with the demo doc (scripts/seed.ts), so reviewers can pick
// the right one. Other accounts get no hint.
const DEMO_HINTS: Record<string, string> = {
  "alice@ajaia.test": "Owns Q1 Roadmap",
  "bob@ajaia.test": "Editor on Q1 Roadmap",
  "carol@ajaia.test": "Viewer on Q1 Roadmap",
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const [{ error }, users, current] = await Promise.all([
    searchParams,
    listUsers(),
    getCurrentUser(),
  ]);

  return (
    <main className="flex flex-1 items-center justify-center bg-subtle p-6">
      <div className="w-full max-w-md">
        <div className="mb-6 flex justify-center">
          <LogoMark />
        </div>
        <div className="rounded-card border border-border bg-surface p-6 shadow-card sm:p-8">
          <h1 className="text-center text-xl font-semibold tracking-tight">
            Sign in to Ajaia Docs
          </h1>
          <p className="mt-1 text-center text-fg-secondary">Demo workspace — choose an account</p>

          {error === "unknown-user" && (
            <p role="alert" className="mt-5 rounded-control bg-red-50 px-3 py-2 text-red-700">
              That account no longer exists. Please pick another user.
            </p>
          )}

          {users.length === 0 ? (
            <p className="mt-6 rounded-control border border-dashed border-border-strong p-4 text-fg-secondary">
              No accounts found. Run <code>npm run db:seed</code> to create the demo users.
            </p>
          ) : (
            <ul className="mt-6 flex flex-col gap-2">
              {users.map((u) => (
                <li key={u.id}>
                  <form action={signInAction}>
                    <input type="hidden" name="userId" value={u.id} />
                    <button
                      type="submit"
                      className="group flex w-full items-center gap-3 rounded-control border border-border px-4 py-3 text-left transition-colors hover:border-border-strong hover:bg-subtle"
                    >
                      <Avatar name={u.name} />
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="flex items-center gap-2">
                          <span className="truncate font-medium">{u.name}</span>
                          {current?.id === u.id && (
                            <span className="rounded-full bg-accent-50 px-2 py-0.5 text-xs font-medium text-accent-700">
                              Current
                            </span>
                          )}
                        </span>
                        <span className="truncate text-xs text-muted">{u.email}</span>
                        {DEMO_HINTS[u.email] && (
                          <span className="mt-0.5 text-xs text-fg-secondary">
                            {DEMO_HINTS[u.email]}
                          </span>
                        )}
                      </span>
                      <ChevronRight
                        aria-hidden
                        className="size-4 text-muted transition-transform group-hover:translate-x-0.5"
                      />
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </div>
        <p className="mt-4 text-center text-xs text-muted">
          Accounts are simulated for this demo — no password needed.
        </p>
      </div>
    </main>
  );
}
