import type { Role } from "@/lib/access";

const STYLES: Record<NonNullable<Role>, string> = {
  owner: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  editor: "bg-green-50 text-green-700 dark:bg-green-950 dark:text-green-300",
  viewer: "bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
};

const LABELS: Record<NonNullable<Role>, string> = {
  owner: "Owner",
  editor: "Editor",
  viewer: "Viewer",
};

export function RoleBadge({ role }: { role: NonNullable<Role> }) {
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STYLES[role]}`}>
      {LABELS[role]}
    </span>
  );
}
