"use client";

import { EditorContent, useEditor, type JSONContent } from "@tiptap/react";
import { editorExtensions } from "@/lib/editor/extensions";
import { SaveStatus } from "./SaveStatus";
import { Toolbar } from "./Toolbar";
import { useAutosave } from "./useAutosave";

type Props = { docId: string; initialContent: JSONContent; canEdit: boolean };

export function Editor({ docId, initialContent, canEdit }: Props) {
  const { status, schedule, flush, retry } = useAutosave(docId);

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
        "aria-label": canEdit ? "Document content" : "Document content (read-only)",
        "aria-readonly": String(!canEdit),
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

  return (
    <div className="mt-4">
      {canEdit && (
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
