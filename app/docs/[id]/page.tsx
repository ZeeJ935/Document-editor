import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Header } from "@/components/Header";
import { RoleBadge } from "@/components/RoleBadge";
import { getCurrentUser } from "@/lib/auth/session";
import { getDocumentWithAccess } from "@/lib/documents";
import { idParamSchema } from "@/lib/validation";

export default async function DocumentPage({ params }: PageProps<"/docs/[id]">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const parsed = idParamSchema.safeParse(await params);
  if (!parsed.success) notFound();

  // Non-members get the same 404 as a missing doc (PLAN.md §4).
  const found = await getDocumentWithAccess(parsed.data.id, user.id);
  if (!found) notFound();
  const { doc, role } = found;

  return (
    <>
      <Header user={user} />
      <main className="mx-auto w-full max-w-4xl flex-1 p-6">
        <Link
          href="/"
          className="text-sm text-zinc-600 hover:underline focus-visible:outline-2 focus-visible:outline-blue-600 dark:text-zinc-400"
        >
          ← All documents
        </Link>
        <div className="mt-4 flex items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">{doc.title}</h1>
          <RoleBadge role={role} />
        </div>
        <p className="mt-6 text-zinc-600 dark:text-zinc-400">The editor is coming in Phase 3.</p>
      </main>
    </>
  );
}
