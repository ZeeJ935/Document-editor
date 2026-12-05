// Class helper, not a wrapper component, so buttons, form submits and Links keep their own
// elements and behaviour.
type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "icon";

const BASE =
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-control font-medium whitespace-nowrap transition-colors disabled:pointer-events-none disabled:opacity-60 aria-disabled:opacity-60";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-accent-600 text-white shadow-card hover:bg-accent-700",
  secondary: "border border-border bg-surface text-fg shadow-card hover:bg-subtle",
  ghost: "text-fg-secondary hover:bg-canvas hover:text-fg",
  danger: "bg-red-600 text-white shadow-card hover:bg-red-700",
};

const SIZES: Record<Size, string> = {
  sm: "h-8 px-3 text-sm",
  md: "h-9 px-4 text-sm",
  icon: "size-8",
};

export function buttonClass(variant: Variant = "secondary", size: Size = "md"): string {
  return `${BASE} ${VARIANTS[variant]} ${SIZES[size]}`;
}
