"use client";

import { Toaster } from "sonner";

export function AppToaster() {
  // Errors replaced inline alerts, so give people time to read them (default is 4s).
  return (
    <Toaster position="bottom-right" richColors closeButton theme="light" duration={8000} />
  );
}
