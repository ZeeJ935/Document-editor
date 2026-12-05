// Shown while the dashboard's server data streams in. The root boundary also covers /login, so
// the screen-reader text stays generic. Phase 6.5 styles this further.
export default function Loading() {
  return (
    <main
      role="status"
      aria-live="polite"
      className="mx-auto w-full max-w-4xl flex-1 animate-pulse p-6 motion-reduce:animate-none"
    >
      <span className="sr-only">Loading…</span>
      <div className="h-8 w-48 rounded bg-zinc-200 dark:bg-zinc-800" />
      <div className="mt-6 h-9 w-64 rounded bg-zinc-200 dark:bg-zinc-800" />
      <div className="mt-6 space-y-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-14 rounded-md bg-zinc-100 dark:bg-zinc-900" />
        ))}
      </div>
    </main>
  );
}
