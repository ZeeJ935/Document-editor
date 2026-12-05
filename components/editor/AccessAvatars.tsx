import { Avatar } from "@/components/Avatar";

type Person = { id: string; name: string; role: string };

const MAX_SHOWN = 3;

/** Overlapping avatars of everyone with access (as of page load): up to 3, then "+n". */
export function AccessAvatars({ people }: { people: Person[] }) {
  const shown = people.slice(0, MAX_SHOWN);
  const extra = people.length - shown.length;
  const summary = people.map((p) => `${p.name} (${p.role})`).join(", ");

  return (
    <div role="img" aria-label={`People with access: ${summary}`} className="flex -space-x-1">
      {shown.map((p) => (
        <span
          key={p.id}
          title={`${p.name} · ${p.role}`}
          className="rounded-full ring-2 ring-surface"
        >
          <Avatar name={p.name} size="sm" />
        </span>
      ))}
      {extra > 0 && (
        <span
          title={people
            .slice(MAX_SHOWN)
            .map((p) => p.name)
            .join(", ")}
          className="flex size-7 items-center justify-center rounded-full bg-canvas text-xs font-medium text-fg-secondary ring-2 ring-surface"
        >
          +{extra}
        </span>
      )}
    </div>
  );
}
