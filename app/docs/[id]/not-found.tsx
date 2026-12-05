import { FileQuestionMark } from "lucide-react";
import Link from "next/link";
import { StatusPage } from "@/components/StatusPage";
import { buttonClass } from "@/components/ui/button";

// Deliberately identical for "doesn't exist" and "no access" so document ids can't be probed.
export default function NotFound() {
  return (
    <StatusPage
      icon={<FileQuestionMark aria-hidden className="size-6" />}
      title="Document not found"
      body="It may have been deleted, or you don't have access to it."
      action={
        <Link href="/" className={buttonClass("primary")}>
          Back to documents
        </Link>
      }
    />
  );
}
