import type { PublicUser } from "@/lib/users";
import { Avatar } from "./Avatar";
import { GuardedLink } from "./GuardedLink";
import { SwitchUserButton } from "./SwitchUserButton";

export function Header({ user }: { user: PublicUser }) {
  return (
    <header className="flex items-center justify-between border-b border-zinc-200 px-6 py-3 dark:border-zinc-800">
      <GuardedLink
        href="/"
        className="text-lg font-semibold tracking-tight focus-visible:outline-2 focus-visible:outline-blue-600"
      >
        Ajaia Docs
      </GuardedLink>
      <div className="flex items-center gap-3">
        <Avatar name={user.name} />
        <span className="hidden text-sm sm:inline">{user.name}</span>
        <SwitchUserButton />
      </div>
    </header>
  );
}
