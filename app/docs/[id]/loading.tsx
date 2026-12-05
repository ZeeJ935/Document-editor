// Shown while the document and access check load. Phase 6.5 styles this further.
export default function Loading() {
  return (
    <main
      role="status"
      aria-live="polite"
      className="mx-auto w-full max-w-4xl flex-1 animate-pulse p-6 motion-reduce:animate-none"
    >
      <span className="sr-only">Loading document…</span>
      <div className="h-4 w-28 rounded bg-zinc-200 dark:bg-zinc-800" />
      <div className="mt-4 h-8 w-2/3 rounded bg-zinc-200 dark:bg-zinc-800" />
      <div className="mt-6 h-10 rounded-md bg-zinc-100 dark:bg-zinc-900" />
      <div className="mt-2 h-96 rounded-md bg-zinc-100 dark:bg-zinc-900" />
    </main>
  );
}
