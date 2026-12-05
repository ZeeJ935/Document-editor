"use client";

import { useId, useRef, type ReactNode, type RefObject } from "react";

// Native popover: light-dismiss, Esc and top layer come from the browser. We only anchor it
// under its trigger (right-aligned) when it opens.
export function Menu({
  trigger,
  triggerLabel,
  triggerClassName,
  children,
  width = "w-56",
  triggerRef,
}: {
  trigger: ReactNode;
  triggerLabel: string;
  triggerClassName: string;
  children: ReactNode;
  width?: string;
  triggerRef?: RefObject<HTMLButtonElement | null>;
}) {
  const id = useId();
  const ownRef = useRef<HTMLButtonElement>(null);
  const buttonRef = triggerRef ?? ownRef;

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        popoverTarget={id}
        // No aria-haspopup="menu": items are plain buttons, not an ARIA menu with arrow-key
        // navigation. The browser exposes aria-expanded for popoverTarget automatically.
        aria-label={triggerLabel}
        className={triggerClassName}
      >
        {trigger}
      </button>
      <div
        id={id}
        popover="auto"
        onToggle={(e) => {
          const button = buttonRef.current;
          const menu = e.currentTarget;
          if (e.newState !== "open" || !button) return;
          const r = button.getBoundingClientRect();
          menu.style.top = `${r.bottom + 6}px`;
          menu.style.left = "auto";
          menu.style.right = `${document.documentElement.clientWidth - r.right}px`;
          // Positioned once (fixed), so close rather than drift away from the trigger.
          const close = () => {
            if (menu.matches(":popover-open")) menu.hidePopover();
            window.removeEventListener("scroll", close, true);
            window.removeEventListener("resize", close);
          };
          window.addEventListener("scroll", close, { capture: true, once: true });
          window.addEventListener("resize", close, { once: true });
        }}
        className={`fade-in fixed m-0 ${width} rounded-card border border-border bg-surface p-1 text-fg shadow-dialog`}
      >
        {children}
      </div>
    </>
  );
}

export const menuItemClass =
  "flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-sm text-fg transition-colors hover:bg-canvas disabled:opacity-60";

/** Closes the popover that contains `el` (after a menu item is chosen). */
export function closeMenuOf(el: HTMLElement | null) {
  el?.closest<HTMLElement>("[popover]")?.hidePopover();
}
