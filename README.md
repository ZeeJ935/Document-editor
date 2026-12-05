# Ajaia Docs

A lightweight, Google-Docs-inspired document editor: rich-text editing with autosave, owner → user sharing with Viewer/Editor roles, and `.txt` / `.md` / `.docx` import. Built with Next.js 16, Tiptap v3 and Drizzle on Neon Postgres.

**Live:** https://document-editor-olive.vercel.app/ · **Video:** [walkthrough](https://drive.google.com/file/d/18ri1WTN2x38UGakCvN4DVaAPHaJFFaus/view?usp=sharing) · **Source:** https://github.com/ZeeJ935/Document-editor

## Demo accounts

Sign-in is simulated: pick an account on the sign-in screen, no password needed.

| Name         | Email            | Seeded state                                                   |
| ------------ | ---------------- | -------------------------------------------------------------- |
| Alice Owner  | alice@ajaia.test | Owns "Q1 Roadmap" (shared with Bob as Editor, Carol as Viewer) |
| Bob Editor   | bob@ajaia.test   | Owns "Meeting notes"; edits "Q1 Roadmap"                       |
| Carol Viewer | carol@ajaia.test | Owns nothing; can only view "Q1 Roadmap"                       |

![Editor as the owner](screenshots/03-editor-owner.png)

## Try it in 60 seconds

Use two browser windows (a normal and a private one) so two people can be signed in at once.

1. **Alice:** sign in as **Alice Owner**, click **New document**, type a title and press Enter.
2. Type a few lines. Make one **bold**, turn one into **Heading 2**, and turn two into a **Bulleted list**. The pill in the top bar shows **Saved**.
3. Click **Share**, choose `bob@ajaia.test`, set the role to **Editor**, click **Invite**.
4. **Bob** (second window): sign in as **Bob Editor**. Open the **Shared with me** tab and the document (it has an **Editor** badge), then type something. Refresh, and the edit is still there. Bob can't rename or share it.
5. **Carol:** in Bob's window use the avatar menu → **Switch user** → **Carol Viewer**. Open "Q1 Roadmap": an amber view-only bar, no toolbar, typing does nothing.
6. **Alice:** back on the dashboard, click **Import file** and pick [samples/sample.docx](samples/sample.docx). It opens as a new document with headings, lists, bold, italic and underline.

## Screenshots

|                                                                                            |                                                                                     |
| ------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| ![Sign in](screenshots/01-login.png) Sign in as a seeded user                              | ![Dashboard](screenshots/02-dashboard.png) Dashboard: My documents / Shared with me |
| ![Owner editor](screenshots/03-editor-owner.png) Owner: toolbar, save pill, access avatars | ![Viewer](screenshots/04-editor-viewer.png) Viewer: read-only, no toolbar           |
| ![Share dialog](screenshots/05-share-dialog.png) Share dialog: invite, change role, remove | ![Import](screenshots/06-import.png) Import: an unsupported file is rejected with a clear toast           |

## Features

- **Documents:** create, rename (owner, 1–200 chars), delete (owner, with a confirm dialog).
- **Rich text:** bold, italic, underline, H1–H3, bulleted and numbered lists, undo/redo, keyboard shortcuts. Toolbar buttons show their active state.
- **Autosave:** about 800 ms after you stop typing, with one request in flight at a time. The save pill shows Saving… / Saved / error with **Retry**. Leaving the editor (back link, logo, Switch user) saves first and asks before discarding an unsaved edit.
- **Sharing:** the owner invites a seeded user by email as **Viewer** or **Editor**, changes the role, or removes access.
- **Dashboard:** **My documents** and **Shared with me** tabs; shared rows show the owner and a role badge.
- **Server-side access control:** every API route checks the session, validates input with zod, then checks the role. Viewers get 403 on writes; non-members get 404. A tab whose access was revoked locks the editor and explains why.
- **Import:** `.txt`, `.md` and `.docx` become new documents owned by the uploader.
- **Content validation:** saved and imported content is checked against the editor's own schema, so unknown nodes and marks are rejected.

## Quick start

Requires Node 24 and a Postgres database (Neon free tier works).

```bash
git clone https://github.com/ZeeJ935/Document-editor.git ajaia-docs
cd ajaia-docs
npm ci
cp .env.example .env.local   # then fill in DATABASE_URL and SESSION_SECRET
npm run db:migrate
npm run db:seed              # 3 users, 2 documents, 2 shares (idempotent)
npm run dev                  # http://localhost:3000
```

`SESSION_SECRET` must be 64 hex characters: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. The tests need no database or env vars.

## Scripts

| Script                       | What it does                                                    |
| ---------------------------- | --------------------------------------------------------------- |
| `npm run dev`                | Dev server                                                      |
| `npm run build` / `start`    | Production build / serve it                                     |
| `npm run lint`               | ESLint                                                          |
| `npm run typecheck`          | `next typegen && tsc --noEmit`                                  |
| `npm test`                   | Vitest (103 tests)                                              |
| `npm run verify`             | lint + typecheck + tests (the gate before every commit)         |
| `npm run db:generate`        | Generate a Drizzle migration from `lib/db/schema.ts`            |
| `npm run db:migrate`         | Apply migrations                                                |
| `npm run db:seed`            | Seed demo users, documents and shares (idempotent)              |
| `npm run db:reset-demo`      | Delete all documents/shares and re-seed (asks for confirmation) |
| `npm run package:submission` | `git archive` the committed files into `ajaia-docs-source.zip`  |

## Importing files

Use **Import file** on the dashboard to turn a file into a new, editable document that you own.

- **Supported:** `.txt`, `.md` (or `.markdown`) and `.docx`, up to 2 MB.
- Headings, lists and basic formatting are kept; images and tables are not.
- `.txt`: blank lines separate paragraphs; a single line break stays a line break. Any markup in the file is kept as literal text. UTF-8 and UTF-16 (with BOM) are accepted.
- The document title is the file name without its extension.
- The converted document must fit the 1 MB save limit, so a very large text file can be rejected even under 2 MB.
- Anything else (e.g. `.pdf`) is rejected with "Unsupported file type", larger files with a size error, and a file renamed to `.docx` that isn't a real Word file with "This file isn't a valid .docx document."

Try it with the samples:

- [samples/sample.md](samples/sample.md) and [samples/sample.docx](samples/sample.docx): H1, H2, a bulleted and a numbered list, bold and italic (the .docx also has underline). The .docx is generated by `npx tsx scripts/write-sample-docx.ts`, from the same builder the import tests use.
- [samples/sample.txt](samples/sample.txt): paragraphs, line breaks, and markup that stays literal text.

## Deployment (Vercel)

The live app needs exactly two environment variables in **Production**:

| Variable         | What it is                                                                                                                                 |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `DATABASE_URL`   | Neon Postgres connection string (added by the Vercel ↔ Neon integration).                                                                  |
| `SESSION_SECRET` | 64 hex chars used to sign the session cookie. Generate it with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. |

Nothing else is read. Vercel sets `NODE_ENV=production`, which turns on the cookie's `Secure` flag. The Neon integration also adds `POSTGRES_*` / `PG*` variables; the app doesn't use them.

To check the variables without revealing values, open **Vercel → Project → Settings → Environment Variables**, filter by **Production**, and confirm both names are listed. Or run `npx vercel env ls --environment production`, which prints names and environments only. After adding or changing a variable, **redeploy** so it takes effect.

Local and production share one database. Migrations are applied with `npm run db:migrate`.

### Resetting the demo data

`npm run db:reset-demo` deletes **all** documents and shares, then re-runs the idempotent seed (3 users, "Q1 Roadmap" shared with Bob as editor and Carol as viewer, and Bob's "Meeting notes"). Users are kept, so signed-in sessions stay valid. It prints the target host and asks you to type `reset` before changing anything, because the database is shared with the live app. `--yes` skips the prompt.

## Manual test plan

Run this on the live URL (PLAN.md §7b). Start from clean data: run `npm run db:reset-demo`. Use two browsers (or a normal and a private window) so two people can be signed in at once.

**Alice (owner)**

- [ ] Sign in as Alice Owner; "Q1 Roadmap" is in My documents
- [ ] **New document** opens the editor
- [ ] Rename the title (type a name, press Enter); the new name shows on the dashboard
- [ ] Apply **bold**, a heading and a bullet list; the save pill shows "Saved"
- [ ] Refresh the page; all formatting survives
- [ ] **Share** → invite `bob@ajaia.test` as **Editor**
- [ ] **Share** → invite `carol@ajaia.test` as **Viewer**

**Bob (editor)**

- [ ] Sign in as Bob; the doc is under **Shared with me** with an **Editor** badge
- [ ] Open it, type a change, see "Saved", refresh; the change persists
- [ ] The title isn't editable and there is no Share button (role badge instead)

**Carol (viewer)**

- [ ] Sign in as Carol; the doc is under **Shared with me** with a **Viewer** badge
- [ ] Open it: amber "view-only" bar, no toolbar, typing does nothing
- [ ] The title isn't editable and there is no Share button
- [ ] API check: in DevTools → Console on the doc page, run
      `fetch(location.pathname.replace('/docs/','/api/documents/'),{method:'PATCH',headers:{'Content-Type':'application/json'},body:'{"title":"x"}'}).then(r=>r.status)`
      and it returns **403**

**Stranger**

- [ ] As Carol, open the URL of Bob's "Meeting notes" (copy it while signed in as Bob); you get the **Document not found** page

**Import (as Alice)**

- [ ] `samples/sample.txt` imports and opens with its paragraphs
- [ ] `samples/sample.md` imports with headings, lists, bold and italic
- [ ] `samples/sample.docx` imports with headings, lists, bold, italic and underline
- [ ] A `.pdf` shows the error toast "Unsupported file type"
- [ ] A file over 2 MB shows a "too large" error toast

## Known limitations

- **Last write wins.** Two people (or two stale tabs) editing the same document at once overwrite each other, with no warning and no merge.
- A document's editor content is capped at 1 MB. Imported files that would convert to more than that are rejected, so imported documents can always be saved.
- A title you type but don't confirm (Enter or clicking away) is lost if the tab closes. A rename that fails while you are navigating away isn't reported.
- Browser Back/Forward can't be cancelled. Pending edits are sent on the way out, but a failure at that moment isn't reported.
- On tab close or refresh, the last edit to a document over about 60 KB may not reach the server. The browser's "Leave site?" prompt is the only safeguard.
- Revoking or downgrading access takes effect on that user's next request. A save already in flight may still land.
- The page for a missing or no-access document returns HTTP 200 with a "Document not found" screen, because the page streams behind a loading state.
- The root loading screen also briefly covers `/login` and the 404 page.
- Mock auth: the sign-in cookie is shared across tabs, so switching user in one tab makes other open tabs save as the new user. Sessions have no server-side expiry or revocation (the cookie lasts 7 days).
- A corrupt `.docx` may be reported as "too large" instead of "not a valid .docx".
- Re-running the seed after renaming a seeded document creates a duplicate, and resets demo share roles.
- The access avatars in the editor's top bar show access as of page load. They refresh after you change sharing in the dialog, but not when someone else changes it.
- Light theme only (no dark mode).
- The PATCH rule (title needs owner, content needs editor) is tested at the access-matrix level, not with a route-level test.

**Out of scope (by design):** real-time co-editing (CRDT/Yjs), presence cursors, comments/suggestions, version history, real authentication/OAuth, images/tables in documents, PDF import, folders, search, mobile-optimised layout. Markdown export and "last edited by" on dashboard rows were planned stretch items and were not built.

## Tech stack

| Layer      | Choice                                                                                |
| ---------- | ------------------------------------------------------------------------------------- |
| Framework  | Next.js 16.5 (App Router, Node runtime for all routes), React 19, TypeScript strict   |
| UI         | Tailwind CSS v4 + `@tailwindcss/typography`, lucide-react icons, sonner toasts        |
| Editor     | Tiptap v3.35 (StarterKit, shared extension list for client and server)                |
| Data       | Drizzle ORM 0.45 + drizzle-kit, `@neondatabase/serverless` (neon-http), Neon Postgres |
| Import     | mammoth (.docx), marked (.md), `@tiptap/html` `generateJSON` + happy-dom              |
| Validation | zod 4                                                                                 |
| Tests      | Vitest 5                                                                              |
| Hosting    | Vercel                                                                                |

## More docs

- [ARCHITECTURE.md](ARCHITECTURE.md): diagram, data model, access model, decisions and trade-offs
- [AI_WORKFLOW.md](AI_WORKFLOW.md): how AI was used, what was changed or rejected, how it was verified
- [SUBMISSION.md](SUBMISSION.md): what's included, what works, what's not done
- [PLAN.md](PLAN.md): the build plan and decisions log · [AI_LOG.md](AI_LOG.md): per-phase AI log
