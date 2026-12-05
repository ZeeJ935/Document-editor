import Link from "next/link";
import { redirect } from "next/navigation";
import { DeleteDocumentButton } from "@/components/DeleteDocumentButton";
import { Header } from "@/components/Header";
import { ImportButton } from "@/components/ImportButton";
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

  return (
    <>
      <Header user={user} />
      <main className="mx-auto w-full max-w-4xl flex-1 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <h1 className="text-2xl font-semibold tracking-tight">Documents</h1>
          {(tab === "shared" || owned.length > 0) && (
            <div className="flex flex-wrap items-start gap-3">
              <ImportButton />
              <NewDocumentButton />
            </div>
          )}
        </div>

        <nav
          aria-label="Document lists"
          className="mt-6 flex gap-1 border-b border-zinc-200 dark:border-zinc-800"
        >
          <TabLink href="/" active={tab === "owned"} label="My documents" count={owned.length} />
          <TabLink
            href="/?tab=shared"
            active={tab === "shared"}
            label="Shared with me"
            count={shared.length}
          />
        </nav>

        {tab === "owned" ? (
          owned.length === 0 ? (
            <EmptyState
              title="No documents yet"
              body="Create your first document to get started."
              action={
                <div className="flex flex-wrap items-start justify-center gap-3">
                  <NewDocumentButton />
                  <ImportButton />
                </div>
              }
            />
          ) : (
            <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {owned.map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-4 py-3">
                  <DocLink
                    id={d.id}
                    title={d.title}
                    meta={`Updated ${formatRelativeTime(d.updatedAt, now)}`}
                  />
                  <DeleteDocumentButton id={d.id} title={d.title} />
                </li>
              ))}
            </ul>
          )
        ) : shared.length === 0 ? (
          <EmptyState
            title="Nothing shared with you yet"
            body="When someone shares a document with you, it will show up here."
          />
        ) : (
          <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {shared.map((d) => (
              <li key={d.id} className="flex items-center justify-between gap-4 py-3">
                <DocLink
                  id={d.id}
                  title={d.title}
                  meta={`Owned by ${d.ownerName} · Updated ${formatRelativeTime(d.updatedAt, now)}`}
                />
                <RoleBadge role={d.role} />
              </li>
            ))}
          </ul>
        )}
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
      className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-blue-600 ${
        active
          ? "border-blue-600 text-blue-700 dark:text-blue-400"
          : "border-transparent text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
      }`}
    >
      {label} ({count})
    </Link>
  );
}

function DocLink({ id, title, meta }: { id: string; title: string; meta: string }) {
  return (
    <Link
      href={`/docs/${id}`}
      className="flex min-w-0 flex-col rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
    >
      <span className="truncate font-medium hover:underline">{title}</span>
      <span className="text-sm text-zinc-600 dark:text-zinc-400">{meta}</span>
    </Link>
  );
}

function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mt-8 flex flex-col items-center gap-3 rounded-lg border border-dashed border-zinc-300 p-10 text-center dark:border-zinc-700">
      <p className="font-medium">{title}</p>
      <p className="text-sm text-zinc-600 dark:text-zinc-400">{body}</p>
      {action}
    </div>
  );
}
