"use client";

import { Ellipsis, Trash } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { apiErrorMessage } from "@/lib/api-client";
import { buttonClass } from "./ui/button";
import { ConfirmDialog } from "./ui/ConfirmDialog";
import { closeMenuOf, Menu, menuItemClass } from "./ui/Menu";

/** The owner's "⋯" row menu on the dashboard: Delete, behind a confirm dialog. */
export function DeleteDocumentButton({ id, title }: { id: string; title: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);

  async function remove() {
    setConfirming(false);
    setPending(true);
    try {
      const res = await fetch(`/api/documents/${id}`, { method: "DELETE" });
      if (!res.ok) {
        toast.error(await apiErrorMessage(res));
        return;
      }
      toast.success(`Deleted “${title}”`);
      router.refresh();
    } catch {
      toast.error("Network error. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <Menu
        triggerLabel={pending ? `Deleting ${title}` : `More actions for ${title}`}
        triggerClassName={buttonClass("ghost", "icon")}
        trigger={<Ellipsis aria-hidden className="size-4" />}
        width="w-44"
        triggerRef={triggerRef}
      >
        <button
          type="button"
          disabled={pending}
          onClick={(e) => {
            closeMenuOf(e.currentTarget);
            setConfirming(true);
          }}
          className={`${menuItemClass} text-red-700 hover:bg-red-50`}
          aria-label={`Delete ${title}`}
        >
          <Trash aria-hidden className="size-4" />
          Delete
        </button>
      </Menu>
      <ConfirmDialog
        open={confirming}
        title={`Delete “${title}”?`}
        body="This permanently deletes the document for everyone it's shared with. This can't be undone."
        confirmLabel="Delete"
        onConfirm={() => void remove()}
        onClose={() => setConfirming(false)}
        returnFocusRef={triggerRef}
      />
    </>
  );
}
