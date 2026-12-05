"use client";

import { TriangleExclamationPoint } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import { StatusPage } from "@/components/StatusPage";
import { buttonClass } from "@/components/ui/button";

// Catches render failures (e.g. the database is unreachable) so users get a readable message
// and a retry instead of Next's default error screen. Details stay in the console/server logs.
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <StatusPage
      icon={<TriangleExclamationPoint aria-hidden className="size-6 text-red-600" />}
      title="Something went wrong"
      body="We couldn't load this page. Please try again in a moment."
      action={
        <div className="flex gap-2">
          <Link href="/" className={buttonClass("secondary")}>
            Back to documents
          </Link>
          <button type="button" onClick={() => retry()} className={buttonClass("primary")}>
            Try again
          </button>
        </div>
      }
    />
  );
}
