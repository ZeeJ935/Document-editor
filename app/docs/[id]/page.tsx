import { ArrowLeft, Eye, FileText } from "lucide-react";
import { notFound, redirect } from "next/navigation";
import { AccessAvatars } from "@/components/editor/AccessAvatars";
import { DocSessionProvider } from "@/components/editor/DocSession";
import { Editor } from "@/components/editor/Editor";
import { SaveStatus } from "@/components/editor/SaveStatus";
import { TitleEditor } from "@/components/editor/TitleEditor";
import { GuardedLink } from "@/components/GuardedLink";
import { RoleBadge } from "@/components/RoleBadge";
import { ShareDialog } from "@/components/ShareDialog";
import { buttonClass } from "@/components/ui/button";
import { UserMenu } from "@/components/UserMenu";
import { can } from "@/lib/access";
import { getCurrentUser } from "@/lib/auth/session";
import { getDocumentWithAccess } from "@/lib/documents";
import { listMembers } from "@/lib/shares";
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
  // Top-bar avatars. Who else has access is owner-only information (listing shares needs the
  // "share" action, PLAN.md §4), so non-owners see just the owner and themselves.
  const [owner, members] = await Promise.all([
    role === "owner" ? user : getUserById(doc.ownerId),
    can(role, "share") ? listMembers(doc.id) : Promise.resolve([]),
  ]);
  const people = [
    ...(owner ? [{ id: owner.id, name: owner.name, role: "Owner" }] : []),
    ...(can(role, "share")
      ? members.map((m) => ({
          id: m.userId,
          name: m.name,
          role: m.role === "editor" ? "Editor" : "Viewer",
        }))
      : [{ id: user.id, name: user.name, role: role === "editor" ? "Editor" : "Viewer" }]),
  ];

  return (
    // Wraps the top bar too, so every way out of the editor goes through the same leave guard.
    // key: a different doc gets a fresh autosave queue.
    <DocSessionProvider key={doc.id} docId={doc.id}>
      <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b border-border bg-surface px-3 sm:px-4">
        <GuardedLink
          href="/"
          aria-label="Back to all documents"
          busyLabel={<ArrowLeft aria-hidden className="size-4 animate-pulse" />}
          className={buttonClass("ghost", "icon")}
        >
          <ArrowLeft aria-hidden className="size-4" />
        </GuardedLink>
        <span className="hidden size-8 shrink-0 items-center justify-center rounded-control bg-accent-50 text-accent-600 sm:flex">
          <FileText aria-hidden className="size-4" />
        </span>
        <div className="flex min-w-0 flex-1 items-center gap-2">
          {can(role, "rename") ? (
            <TitleEditor key={doc.id} docId={doc.id} initialTitle={doc.title} />
          ) : (
            <h1 title={doc.title} className="min-w-0 truncate px-1.5 text-base font-semibold">
              {doc.title}
            </h1>
          )}
          {canEdit && <SaveStatus />}
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <span className="hidden sm:block">
            <AccessAvatars people={people} />
          </span>
          {can(role, "share") ? (
            <ShareDialog docId={doc.id} docTitle={doc.title} />
          ) : (
            <RoleBadge role={role} />
          )}
          <span aria-hidden className="h-6 w-px bg-border" />
          <UserMenu user={user} />
        </div>
      </header>
      {!canEdit && (
        <p
          role="note"
          className="flex items-center justify-center gap-2 border-b border-amber-200 bg-amber-50 px-6 py-2 text-amber-900"
        >
          <Eye aria-hidden className="size-4 shrink-0" />
          You have view-only access. Ask {owner?.name ?? "the owner"} for edit access.
        </p>
      )}
      <main className="flex flex-1 flex-col">
        <Editor key={doc.id} initialContent={doc.content} canEdit={canEdit} />
      </main>
    </DocSessionProvider>
  );
}
