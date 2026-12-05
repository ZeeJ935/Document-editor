import StarterKit from "@tiptap/starter-kit";

// Single source of truth for the document schema: used by the client editor AND server-side
// generateJSON (seed/import), so imported content is constrained to exactly what the editor supports.
export const editorExtensions = [
  StarterKit.configure({
    heading: { levels: [1, 2, 3] },
    link: { openOnClick: false },
  }),
];
