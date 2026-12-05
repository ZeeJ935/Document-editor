import { FileText } from "lucide-react";

export function LogoMark() {
  return (
    <span
      aria-hidden="true"
      className="flex size-7 items-center justify-center rounded-control bg-accent-600 text-white"
    >
      <FileText className="size-4" strokeWidth={2.25} />
    </span>
  );
}
