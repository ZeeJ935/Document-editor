import { notFound, redirect } from "next/navigation";
import { BackLink } from "@/components/editor/BackLink";
import { DocSessionProvider } from "@/components/editor/DocSession";
import { Editor } from "@/components/editor/Editor";
import { TitleEditor } from "@/components/editor/TitleEditor";
import { Header } from "@/components/Header";
import { RoleBadge } from "@/components/RoleBadge";
import { ShareDialog } from "@/components/ShareDialog";
import { can } from "@/lib/access";
import { getCurrentUser } from "@/lib/auth/session";
import { getDocumentWithAccess } from "@/lib/documents";
import { getUserById } from "@/lib/users";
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

  const canEdit = can(role, "edit");
  const owner = role === "owner" ? null : await getUserById(doc.ownerId);

  return (
    <>
      <Header user={user} />
      <main className="mx-auto w-full max-w-4xl flex-1 p-6">
        {/* key: a different doc gets a fresh autosave queue. */}
        <DocSessionProvider key={doc.id} docId={doc.id}>
          <BackLink />
          <div className="mt-4 flex items-start gap-3">
            {can(role, "rename") ? (
              <TitleEditor key={doc.id} docId={doc.id} initialTitle={doc.title} />
            ) : (
              <h1
                title={doc.title}
                className="min-w-0 flex-1 truncate text-2xl font-semibold tracking-tight"
              >
                {doc.title}
              </h1>
            )}
            <span className="mt-2">
              <RoleBadge role={role} />
            </span>
            {can(role, "share") && (
              <span className="mt-1">
                <ShareDialog docId={doc.id} />
              </span>
            )}
          </div>
          {!canEdit && (
            <p
              role="note"
              className="mt-4 rounded-md border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200"
            >
              You have view-only access. Ask {owner?.name ?? "the owner"} for edit access.
            </p>
          )}
          <Editor key={doc.id} initialContent={doc.content} canEdit={canEdit} />
        </DocSessionProvider>
      </main>
    </>
  );
}
