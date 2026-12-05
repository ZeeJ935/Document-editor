import { FileText, Inbox } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Avatar } from "@/components/Avatar";
import { DeleteDocumentButton } from "@/components/DeleteDocumentButton";
import { Header } from "@/components/Header";
import { ImportButton, ImportHelp } from "@/components/ImportButton";
import { NewDocumentButton } from "@/components/NewDocumentButton";
import { RoleBadge } from "@/components/RoleBadge";
import { getCurrentUser } from "@/lib/auth/session";
import { listOwned, listShared } from "@/lib/documents";
import { formatRelativeTime } from "@/lib/format";

type Tab = "owned" | "shared";

export default async function Dashboard({ searchParams }: PageProps<"/">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const { tab: tabParam } = await searchParams;
  const tab: Tab = tabParam === "shared" ? "shared" : "owned";
  const [owned, shared] = await Promise.all([listOwned(user.id), listShared(user.id)]);
  const now = new Date();
  // The empty "My documents" state carries its own actions; don't show them twice.
  const showActions = tab === "shared" || owned.length > 0;

  return (
    <>
      <Header user={user} />
      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-10">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-2xl font-semibold tracking-tight">Documents</h1>
          {showActions && (
            <div className="flex gap-2">
              <ImportButton />
              <NewDocumentButton />
            </div>
          )}
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <nav
            aria-label="Document lists"
            className="inline-flex rounded-control border border-border bg-canvas p-1"
          >
            <TabLink href="/" active={tab === "owned"} label="My documents" count={owned.length} />
            <TabLink
              href="/?tab=shared"
              active={tab === "shared"}
              label="Shared with me"
              count={shared.length}
            />
          </nav>
          {showActions && <ImportHelp className="max-w-sm text-right max-md:text-left" />}
        </div>

        <div className="mt-4">
          {tab === "owned" ? (
            owned.length === 0 ? (
              <EmptyState
                icon={<FileText aria-hidden className="size-6" />}
                title="No documents yet"
                body="Create a document or import a .txt, .md or .docx file to get started."
                action={
                  <div className="flex flex-col items-center gap-2">
                    <div className="flex gap-2">
                      <ImportButton />
                      <NewDocumentButton />
                    </div>
                    <ImportHelp />
                  </div>
                }
              />
            ) : (
              <DocList>
                {owned.map((d) => (
                  <DocRow
                    key={d.id}
                    id={d.id}
                    title={d.title}
                    edited={formatRelativeTime(d.updatedAt, now)}
                    actions={<DeleteDocumentButton id={d.id} title={d.title} />}
                  />
                ))}
              </DocList>
            )
          ) : shared.length === 0 ? (
            <EmptyState
              icon={<Inbox aria-hidden className="size-6" />}
              title="Nothing shared with you yet"
              body="When someone shares a document with you, it will show up here."
            />
          ) : (
            <DocList>
              {shared.map((d) => (
                <DocRow
                  key={d.id}
                  id={d.id}
                  title={d.title}
                  edited={formatRelativeTime(d.updatedAt, now)}
                  owner={d.ownerName}
                  badge={<RoleBadge role={d.role} />}
                />
              ))}
            </DocList>
          )}
        </div>
      </main>
    </>
  );
}

function TabLink({
  href,
  active,
  label,
  count,
}: {
  href: string;
  active: boolean;
  label: string;
  count: number;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
        active ? "bg-surface text-fg shadow-card" : "text-fg-secondary hover:text-fg"
      }`}
    >
      {label}
      <span className={active ? "text-accent-700" : "text-fg-secondary"}>· {count}</span>
    </Link>
  );
}

function DocList({ children }: { children: React.ReactNode }) {
  return (
    <ul className="divide-y divide-border overflow-hidden rounded-card border border-border bg-surface shadow-card">
      {children}
    </ul>
  );
}

function DocRow({
  id,
  title,
  edited,
  owner,
  badge,
  actions,
}: {
  id: string;
  title: string;
  edited: string;
  owner?: string;
  badge?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    // The title link stretches over the whole row (after:inset-0); the actions sit above it.
    <li className="relative flex min-h-14 items-center gap-3 px-4 py-2.5 transition-colors hover:bg-subtle has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-accent-600 has-[a:focus-visible]:ring-inset">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-control bg-accent-50 text-accent-600">
        <FileText aria-hidden className="size-4" />
      </span>
      <Link
        href={`/docs/${id}`}
        className="min-w-0 flex-1 truncate font-semibold after:absolute after:inset-0 after:content-[''] focus-visible:outline-none"
      >
        {title}
      </Link>
      {owner && (
        <span className="hidden items-center gap-2 text-fg-secondary md:flex">
          <Avatar name={owner} size="xs" />
          {owner}
        </span>
      )}
      {badge}
      <span className="w-36 shrink-0 text-right text-xs text-muted">Edited {edited}</span>
      {actions && <span className="relative z-10 flex">{actions}</span>}
    </li>
  );
}

function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-card border border-dashed border-border-strong bg-surface px-6 py-14 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-canvas text-muted">
        {icon}
      </span>
      <div>
        <p className="font-medium">{title}</p>
        <p className="mt-1 text-fg-secondary">{body}</p>
      </div>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
