import { FileQuestionMark } from "lucide-react";
import Link from "next/link";
import { StatusPage } from "@/components/StatusPage";
import { buttonClass } from "@/components/ui/button";

export default function NotFound() {
  return (
    <StatusPage
      icon={<FileQuestionMark aria-hidden className="size-6" />}
      title="Page not found"
      body="The page you're looking for doesn't exist."
      action={
        <Link href="/" className={buttonClass("primary")}>
          Back to documents
        </Link>
      }
    />
  );
}
