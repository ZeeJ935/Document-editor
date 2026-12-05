import Link from "next/link";
import { signOutAction } from "@/lib/auth/actions";
import type { PublicUser } from "@/lib/users";
import { Avatar } from "./Avatar";

export function Header({ user }: { user: PublicUser }) {
  return (
    <header className="flex items-center justify-between border-b border-zinc-200 px-6 py-3 dark:border-zinc-800">
      <Link
        href="/"
        className="text-lg font-semibold tracking-tight focus-visible:outline-2 focus-visible:outline-blue-600"
      >
        Ajaia Docs
      </Link>
      <div className="flex items-center gap-3">
        <Avatar name={user.name} />
        <span className="hidden text-sm sm:inline">{user.name}</span>
        <form action={signOutAction}>
          <button
            type="submit"
            className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-zinc-700 dark:hover:bg-zinc-900"
          >
            Switch user
          </button>
        </form>
      </div>
    </header>
  );
}
