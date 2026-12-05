import type { Metadata } from "next";
import { Avatar } from "@/components/Avatar";
import { signInAction } from "@/lib/auth/actions";
import { getCurrentUser } from "@/lib/auth/session";
import { listUsers } from "@/lib/users";

export const metadata: Metadata = { title: "Sign in · Ajaia Docs" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const [{ error }, users, current] = await Promise.all([
    searchParams,
    listUsers(),
    getCurrentUser(),
  ]);

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 p-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Sign in as…</h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Demo app — simulated accounts. Pick a user to continue.
        </p>
      </div>

      {error === "unknown-user" && (
        <p
          role="alert"
          className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300"
        >
          That account no longer exists. Please pick another user.
        </p>
      )}

      {users.length === 0 ? (
        <p className="rounded-md border border-dashed p-4 text-sm text-zinc-600 dark:text-zinc-400">
          No accounts found. Run <code className="font-mono">npm run db:seed</code> to create the
          demo users.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {users.map((u) => (
            <li key={u.id}>
              <form action={signInAction}>
                <input type="hidden" name="userId" value={u.id} />
                <button
                  type="submit"
                  className="flex w-full items-center gap-3 rounded-lg border border-zinc-200 p-4 text-left transition-colors hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-zinc-800 dark:hover:bg-zinc-900"
                >
                  <Avatar name={u.name} />
                  <span className="flex flex-col">
                    <span className="font-medium">{u.name}</span>
                    <span className="text-sm text-zinc-600 dark:text-zinc-400">{u.email}</span>
                  </span>
                  {current?.id === u.id && (
                    <span className="ml-auto rounded-full bg-blue-50 px-2 py-0.5 text-xs text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                      Current
                    </span>
                  )}
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
