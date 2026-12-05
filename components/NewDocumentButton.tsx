"use client";

import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { apiErrorMessage } from "@/lib/api-client";
import { buttonClass } from "./ui/button";

export function NewDocumentButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function create() {
    setPending(true);
    try {
      const res = await fetch("/api/documents", { method: "POST" });
      if (!res.ok) {
        toast.error(await apiErrorMessage(res));
        setPending(false);
        return;
      }
      const { id } = (await res.json()) as { id: string };
      // Stay "pending" through navigation so the button can't be double-clicked.
      router.push(`/docs/${id}`);
    } catch {
      toast.error("Network error. Check your connection and try again.");
      setPending(false);
    }
  }

  return (
    <button
      type="button"
      onClick={create}
      disabled={pending}
      aria-busy={pending}
      className={buttonClass("primary")}
    >
      <Plus aria-hidden className="size-4" />
      {pending ? "Creating…" : "New document"}
    </button>
  );
}
