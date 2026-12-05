"use client";

import { EditorContent, useEditor, type JSONContent } from "@tiptap/react";
import { useEffect } from "react";
import { GuardedLink } from "@/components/GuardedLink";
import { editorExtensions } from "@/lib/editor/extensions";
import { useDocSession } from "./DocSession";
import { SaveStatus } from "./SaveStatus";
import { Toolbar } from "./Toolbar";

type Props = { initialContent: JSONContent; canEdit: boolean };

export function Editor({ initialContent, canEdit }: Props) {
  const { status, schedule, flush, retry, leaving } = useDocSession();
  const blocked = status.state === "blocked" ? status : null;
  // Declarative so Tiptap's option refresh on re-render keeps the attributes in sync.
  const readOnly = !canEdit || blocked !== null;

  const editor = useEditor({
    extensions: editorExtensions,
    content: initialContent,
    // SSR renders the skeleton below; the editor mounts on the client only (no hydration mismatch).
    immediatelyRender: false,
    // The toolbar subscribes to exactly what it needs via useEditorState.
    shouldRerenderOnTransaction: false,
    editable: canEdit,
    editorProps: {
      attributes: {
        class:
          "prose prose-zinc dark:prose-invert max-w-none min-h-[60vh] px-1 py-4 focus:outline-none",
        role: "textbox",
        "aria-multiline": "true",
        "aria-label": readOnly ? "Document content (read-only)" : "Document content",
        "aria-readonly": String(readOnly),
      },
    },
    onUpdate: ({ editor, transaction }) => {
      // Tiptap also emits "update" when only a plugin changed the doc (StarterKit's TrailingNode
      // appends an empty paragraph after a final list/heading on the first transaction after
      // load). Saving that would 403 for viewers and bump updatedAt just by opening the doc.
      if (!canEdit || !transaction.docChanged) return;
      schedule(editor.getJSON());
    },
    onBlur: () => flush(),
  });

  // Lock the editor when a save was rejected because access changed (nothing typed could ever
  // be saved), and while saving before leaving (a keystroke then would miss that save).
  const editable = canEdit && !blocked && !leaving;
  useEffect(() => {
    if (editor && editor.isEditable !== editable) editor.setEditable(editable);
  }, [editor, editable]);

  return (
    <div className="mt-4">
      {blocked && (
        <div
          role="alert"
          className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900 dark:border-red-900 dark:bg-red-950 dark:text-red-200"
        >
          <span>{blocked.message} Your latest change wasn&apos;t saved.</span>
          {/* 404 means the doc is gone for this user; reloading would only show the 404 page. */}
          {blocked.reason === "no-access" ? (
            <GuardedLink
              href="/"
              className="font-medium underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
            >
              Back to all documents
            </GuardedLink>
          ) : (
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded px-2 py-1 font-medium underline hover:bg-red-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 dark:hover:bg-red-900"
            >
              Reload
            </button>
          )}
        </div>
      )}
      {canEdit && !blocked && (
        <div className="sticky top-0 z-10 flex min-h-11 flex-wrap items-center justify-between gap-2 border-y border-zinc-200 bg-white/95 py-1.5 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/95">
          {editor ? <Toolbar editor={editor} /> : <span />}
          <SaveStatus status={status} onRetry={retry} />
        </div>
      )}
      {editor ? (
        <EditorContent editor={editor} />
      ) : (
        <div className="mt-4 min-h-[60vh] space-y-3">
          <span role="status" className="sr-only">
            Loading editor…
          </span>
          <div className="h-4 w-2/3 animate-pulse rounded bg-zinc-100 dark:bg-zinc-800" />
          <div className="h-4 w-1/2 animate-pulse rounded bg-zinc-100 dark:bg-zinc-800" />
        </div>
      )}
    </div>
  );
}
