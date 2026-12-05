// Shown while the dashboard's server data streams in. The root boundary also covers /login, so
// the screen-reader text stays generic.
export default function Loading() {
  return (
    <main
      role="status"
      aria-live="polite"
      className="mx-auto w-full max-w-5xl flex-1 animate-pulse px-6 py-10 motion-reduce:animate-none"
    >
      <span className="sr-only">Loading…</span>
      <div className="h-8 w-40 rounded-control bg-canvas" />
      <div className="mt-6 h-10 w-72 rounded-control bg-canvas" />
      <div className="mt-4 divide-y divide-border rounded-card border border-border">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex items-center gap-3 px-4 py-3">
            <div className="size-8 rounded-control bg-canvas" />
            <div className="h-4 flex-1 rounded bg-canvas" />
            <div className="h-3 w-24 rounded bg-canvas" />
          </div>
        ))}
      </div>
    </main>
  );
}
