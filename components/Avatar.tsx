function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

// Muted, AA-contrast pairs; the same user always gets the same colour everywhere. A deliberate
// exception to the single-accent tokens: avatars need distinct hues to tell people apart.
const COLOURS = [
  "bg-indigo-100 text-indigo-800",
  "bg-emerald-100 text-emerald-800",
  "bg-amber-100 text-amber-900",
  "bg-rose-100 text-rose-800",
  "bg-sky-100 text-sky-800",
  "bg-violet-100 text-violet-800",
  "bg-teal-100 text-teal-800",
  "bg-orange-100 text-orange-900",
] as const;

function colourFor(seed: string): string {
  let hash = 0;
  for (const ch of seed) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return COLOURS[hash % COLOURS.length] ?? COLOURS[0];
}

const SIZES = { xs: "size-6 text-[10px]", sm: "size-7 text-xs", md: "size-9 text-sm" } as const;

export function Avatar({
  name,
  seed,
  size = "md",
  className = "",
}: {
  name: string;
  /** Stable key for the colour (email or id); defaults to the name. */
  seed?: string;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center rounded-full font-semibold ${SIZES[size]} ${colourFor(seed ?? name)} ${className}`}
    >
      {initials(name)}
    </span>
  );
}
