import { generateJSON } from "@tiptap/html/server";
import type { JSONContent } from "@tiptap/react";
import { and, eq } from "drizzle-orm";
import type { ShareRole } from "@/lib/access";
import { db } from "@/lib/db";
import { documents, documentShares, users } from "@/lib/db/schema";
import { editorExtensions } from "@/lib/editor/extensions";

// Idempotent: users upsert by email, documents are skipped if (title, owner) already exists,
// shares upsert by (document, user). Safe to run repeatedly against any environment.
// Callers must load env (scripts/load-env) before importing this module: lib/db reads it.

const USERS = [
  { key: "alice", email: "alice@ajaia.test", name: "Alice Owner" },
  { key: "bob", email: "bob@ajaia.test", name: "Bob Editor" },
  { key: "carol", email: "carol@ajaia.test", name: "Carol Viewer" },
] as const;
type UserKey = (typeof USERS)[number]["key"];

const DOCS: {
  title: string;
  owner: UserKey;
  html: string;
  shares: { user: UserKey; role: ShareRole }[];
}[] = [
  {
    title: "Q1 Roadmap",
    owner: "alice",
    html: `
      <h1>Q1 Roadmap</h1>
      <p>Our focus this quarter is <strong>shipping the editor</strong>, with <em>careful</em> attention to <u>sharing</u>.</p>
      <h2>Goals</h2>
      <ul>
        <li><p>Rich-text editing with autosave</p></li>
        <li><p>Share documents as <strong>viewer</strong> or <strong>editor</strong></p></li>
        <li><p>Import .txt and .md files</p></li>
      </ul>`,
    shares: [
      { user: "bob", role: "editor" },
      { user: "carol", role: "viewer" },
    ],
  },
  {
    title: "Meeting notes",
    owner: "bob",
    html: `
      <h2>Weekly sync</h2>
      <ol>
        <li><p>Review roadmap progress</p></li>
        <li><p>Decide on import formats</p></li>
      </ol>
      <p><em>Next meeting: Monday.</em></p>`,
    shares: [],
  },
];

export type SeedSummary = {
  users: number;
  docsCreated: number;
  docsSkipped: number;
  shares: number;
};

export async function seedDemo(): Promise<SeedSummary> {
  const summary: SeedSummary = { users: 0, docsCreated: 0, docsSkipped: 0, shares: 0 };
  const ids = {} as Record<UserKey, string>;
  for (const u of USERS) {
    const [row] = await db
      .insert(users)
      .values({ email: u.email, name: u.name })
      .onConflictDoUpdate({ target: users.email, set: { name: u.name } })
      .returning({ id: users.id });
    ids[u.key] = row.id;
    summary.users++;
  }
  console.log(`users: ${USERS.length} upserted`);

  for (const d of DOCS) {
    const ownerId = ids[d.owner];
    const existing = await db
      .select({ id: documents.id })
      .from(documents)
      .where(and(eq(documents.title, d.title), eq(documents.ownerId, ownerId)))
      .limit(1);

    let docId = existing[0]?.id;
    if (docId) {
      console.log(`doc "${d.title}": exists, skipped`);
      summary.docsSkipped++;
    } else {
      const content = generateJSON(d.html, editorExtensions) as JSONContent;
      const [row] = await db
        .insert(documents)
        .values({ title: d.title, content, ownerId, updatedBy: ownerId })
        .returning({ id: documents.id });
      docId = row.id;
      console.log(`doc "${d.title}": created`);
      summary.docsCreated++;
    }

    for (const s of d.shares) {
      await db
        .insert(documentShares)
        .values({ documentId: docId, userId: ids[s.user], role: s.role })
        .onConflictDoUpdate({
          target: [documentShares.documentId, documentShares.userId],
          set: { role: s.role },
        });
      summary.shares++;
    }
    if (d.shares.length) console.log(`  shares: ${d.shares.length} upserted`);
  }
  return summary;
}
