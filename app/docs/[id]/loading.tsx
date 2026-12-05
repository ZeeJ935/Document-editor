// Shown while the document and access check load: same frame as the editor page.
export default function Loading() {
  return (
    <div role="status" aria-live="polite" className="flex flex-1 flex-col">
      <span className="sr-only">Loading document…</span>
      <div className="flex h-14 items-center gap-3 border-b border-border px-4">
        <div className="size-8 rounded-control bg-canvas" />
        <div className="h-4 w-48 animate-pulse rounded bg-canvas motion-reduce:animate-none" />
      </div>
      <div className="h-11 border-b border-border" />
      <div className="flex-1 bg-canvas px-4 pt-8 max-md:px-0 max-md:pt-0">
        <div className="mx-auto min-h-[1000px] w-full max-w-[816px] animate-pulse space-y-4 border border-border bg-surface px-24 py-[72px] shadow-card motion-reduce:animate-none max-lg:px-6 max-lg:py-8">
          <div className="h-7 w-2/3 rounded bg-canvas" />
          <div className="h-4 w-full rounded bg-canvas" />
          <div className="h-4 w-5/6 rounded bg-canvas" />
          <div className="h-4 w-3/4 rounded bg-canvas" />
        </div>
      </div>
    </div>
  );
}
