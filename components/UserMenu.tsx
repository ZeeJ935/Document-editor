import type { PublicUser } from "@/lib/users";
import { Avatar } from "./Avatar";
import { SwitchUserButton } from "./SwitchUserButton";
import { Menu } from "./ui/Menu";

export function UserMenu({ user }: { user: PublicUser }) {
  return (
    <Menu
      triggerLabel={`Account: ${user.name}`}
      triggerClassName="rounded-full transition-shadow hover:ring-2 hover:ring-border"
      trigger={<Avatar name={user.name} size="sm" />}
    >
      <div className="flex items-center gap-3 px-2.5 py-2">
        <Avatar name={user.name} />
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{user.name}</p>
          <p className="truncate text-xs text-muted">{user.email}</p>
        </div>
      </div>
      <div className="my-1 h-px bg-border" />
      <SwitchUserButton />
    </Menu>
  );
}
