import type { Role } from "@/lib/access";

const STYLES: Record<NonNullable<Role>, string> = {
  owner: "bg-canvas text-fg-secondary ring-border",
  editor: "bg-accent-50 text-accent-700 ring-accent-100",
  viewer: "bg-amber-50 text-amber-800 ring-amber-200",
};

const LABELS: Record<NonNullable<Role>, string> = {
  owner: "Owner",
  editor: "Editor",
  viewer: "Viewer",
};

export function RoleBadge({ role }: { role: NonNullable<Role> }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${STYLES[role]}`}
    >
      {LABELS[role]}
    </span>
  );
}
