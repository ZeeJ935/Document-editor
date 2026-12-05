import Link from "next/link";

// Deliberately identical for "doesn't exist" and "no access" so document ids can't be probed.
export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
      <h1 className="text-2xl font-semibold tracking-tight">Document not found</h1>
      <p className="text-zinc-600 dark:text-zinc-400">
        It may have been deleted, or you don&apos;t have access to it.
      </p>
      <Link
        href="/"
        className="mt-2 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
      >
        Back to documents
      </Link>
    </main>
  );
}
