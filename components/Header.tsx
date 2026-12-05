import type { PublicUser } from "@/lib/users";
import { GuardedLink } from "./GuardedLink";
import { LogoMark } from "./LogoMark";
import { UserMenu } from "./UserMenu";

export function Header({ user }: { user: PublicUser }) {
  return (
    <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between border-b border-border bg-surface px-6">
      <GuardedLink href="/" className="flex items-center gap-2.5 rounded-control font-semibold">
        <LogoMark />
        Ajaia Docs
      </GuardedLink>
      <UserMenu user={user} />
    </header>
  );
}
