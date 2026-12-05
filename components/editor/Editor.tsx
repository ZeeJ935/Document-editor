"use client";

import { EditorContent, useEditor, type JSONContent } from "@tiptap/react";
import { useEffect } from "react";
import { GuardedLink } from "@/components/GuardedLink";
import { editorExtensions } from "@/lib/editor/extensions";
import { useDocSession } from "./DocSession";
import { Toolbar } from "./Toolbar";

type Props = { initialContent: JSONContent; canEdit: boolean };

export function Editor({ initialContent, canEdit }: Props) {
  const { status, schedule, flush, leaving } = useDocSession();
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
          "prose prose-zinc doc-prose max-w-none min-h-[800px] focus:outline-none",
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
    <div className="flex flex-1 flex-col">
      {blocked && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-center gap-3 border-b border-red-200 bg-red-50 px-6 py-2.5 text-red-800"
        >
          <span>{blocked.message} Your latest change wasn&apos;t saved.</span>
          {/* 404 means the doc is gone for this user; reloading would only show the 404 page. */}
          {blocked.reason === "no-access" ? (
            <GuardedLink href="/" className="rounded font-medium underline">
              Back to all documents
            </GuardedLink>
          ) : (
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded px-2 py-0.5 font-medium underline hover:bg-red-100"
            >
              Reload
            </button>
          )}
        </div>
      )}
      {canEdit && !blocked && (
        <div className="sticky top-14 z-10 flex h-11 items-center justify-center border-b border-border bg-surface/95 px-4 backdrop-blur max-md:justify-start max-md:overflow-x-auto">
          {editor && <Toolbar editor={editor} />}
        </div>
      )}
      <div className="flex-1 bg-canvas px-4 pt-8 pb-16 max-md:px-0 max-md:pt-0">
        <div className="mx-auto min-h-[1000px] w-full max-w-[816px] border border-border bg-surface px-24 py-[72px] shadow-card max-lg:px-6 max-lg:py-8 max-md:min-h-[calc(100vh-7rem)] max-md:border-x-0 max-md:p-6">
          {editor ? (
            <EditorContent editor={editor} />
          ) : (
            <div className="space-y-3">
              <span role="status" className="sr-only">
                Loading editor…
              </span>
              <div className="h-4 w-2/3 animate-pulse rounded bg-canvas" />
              <div className="h-4 w-1/2 animate-pulse rounded bg-canvas" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
