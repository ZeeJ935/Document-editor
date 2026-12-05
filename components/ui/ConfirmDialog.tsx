"use client";

import { useEffect, useId, useRef, type RefObject } from "react";
import { buttonClass } from "./button";

// Native modal <dialog>: focus is contained and Esc closes it. Focus starts on Cancel so an
// accidental Enter never confirms a destructive action.
export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel,
  onConfirm,
  onClose,
  returnFocusRef,
}: {
  open: boolean;
  title: string;
  body: string;
  confirmLabel: string;
  onConfirm: () => void;
  onClose: () => void;
  /** Where focus goes after closing (the opener may have been inside a now-hidden menu). */
  returnFocusRef?: RefObject<HTMLElement | null>;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const bodyId = useId();
  // A press that starts inside (e.g. selecting text) and ends on the backdrop isn't a backdrop click.
  const pressedOnBackdrop = useRef(false);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      cancelRef.current?.focus();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={bodyId}
      onClose={() => {
        onClose();
        returnFocusRef?.current?.focus();
      }}
      // A click on the backdrop lands on the <dialog> element itself.
      onPointerDown={(e) => {
        pressedOnBackdrop.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && pressedOnBackdrop.current) onClose();
      }}
      className="fade-in m-auto w-full max-w-sm rounded-card border border-border bg-surface p-0 text-fg shadow-dialog backdrop:bg-overlay"
    >
      <div className="p-5">
        <h2 id={titleId} className="text-base font-semibold">
          {title}
        </h2>
        <p id={bodyId} className="mt-1.5 text-fg-secondary">
          {body}
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            ref={cancelRef}
            type="button"
            onClick={onClose}
            className={buttonClass("secondary")}
          >
            Cancel
          </button>
          <button type="button" onClick={onConfirm} className={buttonClass("danger")}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}
