"use client";

import { useEditorState, type Editor } from "@tiptap/react";

type Shortcut = readonly string[]; // e.g. ["Mod", "Alt", "2"]

type ToolbarItem = {
  id: string;
  glyph: React.ReactNode;
  label: string;
  shortcut: Shortcut;
  run: (editor: Editor) => void;
  /** Toggle buttons expose their state via aria-pressed; undo/redo are plain actions. */
  active?: keyof ActiveState;
  enabled?: keyof ActiveState;
};

type ActiveState = ReturnType<typeof selectState>;

function selectState({ editor }: { editor: Editor }) {
  return {
    bold: editor.isActive("bold"),
    italic: editor.isActive("italic"),
    underline: editor.isActive("underline"),
    h1: editor.isActive("heading", { level: 1 }),
    h2: editor.isActive("heading", { level: 2 }),
    h3: editor.isActive("heading", { level: 3 }),
    // Paragraphs also sit inside list items; only call it "Normal text" outside lists.
    paragraph:
      editor.isActive("paragraph") &&
      !editor.isActive("bulletList") &&
      !editor.isActive("orderedList"),
    bulletList: editor.isActive("bulletList"),
    orderedList: editor.isActive("orderedList"),
    canUndo: editor.can().undo(),
    canRedo: editor.can().redo(),
  };
}

const GROUPS: ToolbarItem[][] = [
  [
    {
      id: "undo",
      glyph: "↶",
      label: "Undo",
      shortcut: ["Mod", "Z"],
      enabled: "canUndo",
      run: (e) => e.chain().focus().undo().run(),
    },
    {
      id: "redo",
      glyph: "↷",
      label: "Redo",
      shortcut: ["Mod", "Shift", "Z"],
      enabled: "canRedo",
      run: (e) => e.chain().focus().redo().run(),
    },
  ],
  [
    {
      id: "bold",
      glyph: <span className="font-bold">B</span>,
      label: "Bold",
      shortcut: ["Mod", "B"],
      active: "bold",
      run: (e) => e.chain().focus().toggleBold().run(),
    },
    {
      id: "italic",
      glyph: <span className="font-serif italic">I</span>,
      label: "Italic",
      shortcut: ["Mod", "I"],
      active: "italic",
      run: (e) => e.chain().focus().toggleItalic().run(),
    },
    {
      id: "underline",
      glyph: <span className="underline">U</span>,
      label: "Underline",
      shortcut: ["Mod", "U"],
      active: "underline",
      run: (e) => e.chain().focus().toggleUnderline().run(),
    },
  ],
  [
    {
      id: "paragraph",
      glyph: "¶",
      label: "Normal text",
      shortcut: ["Mod", "Alt", "0"],
      active: "paragraph",
      run: (e) => e.chain().focus().setParagraph().run(),
    },
    {
      id: "h1",
      glyph: "H1",
      label: "Heading 1",
      shortcut: ["Mod", "Alt", "1"],
      active: "h1",
      run: (e) => e.chain().focus().toggleHeading({ level: 1 }).run(),
    },
    {
      id: "h2",
      glyph: "H2",
      label: "Heading 2",
      shortcut: ["Mod", "Alt", "2"],
      active: "h2",
      run: (e) => e.chain().focus().toggleHeading({ level: 2 }).run(),
    },
    {
      id: "h3",
      glyph: "H3",
      label: "Heading 3",
      shortcut: ["Mod", "Alt", "3"],
      active: "h3",
      run: (e) => e.chain().focus().toggleHeading({ level: 3 }).run(),
    },
  ],
  [
    {
      id: "bulletList",
      glyph: "•≡",
      label: "Bulleted list",
      shortcut: ["Mod", "Shift", "8"],
      active: "bulletList",
      run: (e) => e.chain().focus().toggleBulletList().run(),
    },
    {
      id: "orderedList",
      glyph: "1.≡",
      label: "Numbered list",
      shortcut: ["Mod", "Shift", "7"],
      active: "orderedList",
      run: (e) => e.chain().focus().toggleOrderedList().run(),
    },
  ],
];

function formatShortcut(keys: Shortcut, isMac: boolean): string {
  if (isMac) {
    const mac: Record<string, string> = { Mod: "⌘", Alt: "⌥", Shift: "⇧" };
    return keys.map((k) => mac[k] ?? k).join("");
  }
  return keys.map((k) => (k === "Mod" ? "Ctrl" : k)).join("+");
}

export function Toolbar({ editor }: { editor: Editor }) {
  // Only re-renders when one of these booleans changes, not on every keystroke.
  const state = useEditorState({ editor, selector: selectState });
  // Safe to read here: the toolbar only renders once the editor exists, i.e. on the client.
  const isMac = /Mac|iPhone|iPad/.test(navigator.userAgent);

  return (
    <div role="group" aria-label="Formatting" className="flex flex-wrap items-center gap-1">
      {GROUPS.map((group, i) => (
        <div key={i} className="flex items-center gap-0.5">
          {i > 0 && <span aria-hidden className="mx-1 h-5 w-px bg-zinc-300 dark:bg-zinc-700" />}
          {group.map((item) => {
            const pressed = item.active ? state[item.active] : undefined;
            const disabled = item.enabled ? !state[item.enabled] : false;
            const hint = `${item.label} (${formatShortcut(item.shortcut, isMac)})`;
            return (
              <button
                key={item.id}
                type="button"
                aria-label={item.label}
                aria-pressed={pressed}
                aria-keyshortcuts={item.shortcut
                  .join("+")
                  .replace("Mod", isMac ? "Meta" : "Control")}
                title={hint}
                disabled={disabled}
                onClick={() => item.run(editor)}
                className={`min-h-8 min-w-8 rounded px-2 py-1 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-40 ${
                  pressed
                    ? "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200"
                    : "text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
                }`}
              >
                {item.glyph}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
