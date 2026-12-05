# PROMPTS.md — phased prompts for Claude Code

**How to use:** paste one phase at a time into Claude Code (start each in **plan mode**: Shift+Tab until it says plan mode). Approve the plan, let it build, check the result in your browser, then run `/clear` and paste the next phase. `/clear` between phases keeps context small; PLAN.md + CLAUDE.md carry the memory.

Your job between phases (this is what you talk about in the video): read the diff, click through the feature, and push back on anything wrong. Log what you changed with `/log-ai`.

---

## Phase 0 — Scaffold & first deploy (do the human steps first, see SETUP_AGENT.md)

```
Read CLAUDE.md and PLAN.md fully. We are in Phase 0 (PLAN.md §8).

The Next.js app is already scaffolded in this folder with create-next-app (TypeScript, Tailwind, App Router, ESLint).

Do this:
1. Check next.config: if `cacheComponents` is enabled, disable it and add a Decisions-log row explaining why (our pages read a session cookie on every request; simpler to keep them dynamic for this scope).
2. Install exactly: @tiptap/react @tiptap/pm @tiptap/starter-kit @tiptap/html drizzle-orm @neondatabase/serverless mammoth marked zod
   and dev deps: drizzle-kit vitest @tailwindcss/typography tsx dotenv prettier
   Do NOT install prisma, @prisma/*, @tiptap/extension-underline or @tiptap/extension-link.
3. Add the typography plugin to globals.css (Tailwind v4 `@plugin` syntax).
4. Add package.json scripts: typecheck (tsc --noEmit), test (vitest run), verify (lint && typecheck && test), db:generate, db:migrate, db:seed (tsx scripts/seed.ts).
5. Create vitest.config.ts (node environment, `@/` alias) and one trivial passing test so verify is green.
6. Create .env.example with DATABASE_URL and SESSION_SECRET (placeholder values, with comments on where to get them).
7. Replace the default home page with a minimal "Ajaia Docs — coming soon" page.
8. Add a .prettierrc (printWidth 100, semi, double quotes).

Acceptance: `npm run verify` and `npm run build` both pass. Then stop and tell me to push and deploy to Vercel.
Finish with /log-ai and /phase-done.
```

---

## Phase 1 — Data layer, seed & mock auth

```
Read PLAN.md §3, §4 (data model, access model, error contract) and §9 (seeded accounts). Phase 1.

Build:
1. lib/db/schema.ts — Drizzle tables users, documents, document_shares exactly as PLAN.md §4 (uuid pks with defaultRandom, jsonb content, role check, composite pk, indexes, cascade delete).
2. lib/db/index.ts — neon-http client (`neon(process.env.DATABASE_URL!)` + `drizzle`). Fail fast with a clear message if DATABASE_URL is missing.
3. drizzle.config.ts (dialect postgresql, schema path, out: ./drizzle). Run db:generate. Tell me before running db:migrate.
4. lib/editor/extensions.ts — export `editorExtensions = [StarterKit.configure({ heading: { levels: [1,2,3] }, link: { openOnClick: false } })]`. This single list is reused by the editor and the server import.
5. scripts/seed.ts — idempotent (upsert by email; skip docs that already exist by title+owner). 3 users from §9; Alice's "Q1 Roadmap" (H1, a bullet list, bold + italic + underline text) shared with Bob as editor and Carol as viewer; Bob's "Meeting notes". Build content with generateJSON from @tiptap/html using editorExtensions.
6. lib/auth/session.ts — HMAC-SHA256 signed cookie `ajaia_session` containing the user id (node:crypto, SESSION_SECRET, httpOnly, sameSite=lax, secure in production, 7 days). Export getCurrentUser(), requireUser() (throws UnauthenticatedError), signIn(userId), signOut(). Use timingSafeEqual.
7. lib/http.ts — jsonError(code, message, status, details?) and handle(fn) wrapper mapping ZodError → 400, UnauthenticatedError → 401, else 500 INTERNAL (console.error server-side only).
8. lib/access.ts — type Role = 'owner'|'editor'|'viewer'|null; getRole(doc, userId, shares); can(role, action) for actions view|edit|rename|share|delete per the matrix. Pure functions, no DB imports.
9. lib/access.test.ts — exhaustive table-driven test of the matrix (every role × every action) + getRole cases.
10. app/login/page.tsx — "Sign in as…" cards for each seeded user (server action calls signIn then redirects to /). Note on the page: "Demo app — simulated accounts".
11. Header component with current user name + "Switch user" (sign out → /login). Redirect unauthenticated users from / to /login.

Acceptance: can sign in as each user and switch; seed runs twice without duplicates; access tests pass; /verify green.
Use the reviewer subagent on the diff, fix critical/major, then /log-ai and /phase-done.
```

---

## Phase 2 — Documents API & dashboard

```
Read PLAN.md §4 (API routes, error contract) and §6 (UX). Phase 2. Use the /new-api-route skill for every route.

Build:
1. lib/validation.ts — zod: idParam (uuid), title (trim, 1–200), createDocument, updateDocument ({ title?, content? } at least one; content must be an object with type 'doc'), shareInput ({ email, role }).
2. lib/documents.ts — data functions: listOwned(userId), listShared(userId) (join owner name + role), getDocumentWithAccess(id, userId) → { doc, role } | null, createDocument(ownerId, title?, content?), updateDocument(...) (sets updated_at, updated_by), deleteDocument.
3. Routes: GET/POST /api/documents, GET/PATCH/DELETE /api/documents/[id] with the access rules from the matrix (non-member 404, viewer content PATCH 403, non-owner rename 403).
4. Dashboard app/page.tsx (Server Component): "New document" button (creates then navigates to /docs/[id]), tabs "My documents (n)" / "Shared with me (n)", rows with title, owner name (shared tab), role badge, relative updated time, delete (owner, with confirm). Empty states with call to action.
5. Placeholder /docs/[id] page that shows the title and role (editor comes in Phase 3); 404 page for no access.

Acceptance: create → appears in My documents; Bob sees "Q1 Roadmap" under Shared with me as Editor, Carol as Viewer; deleting works for owner only; unauthenticated API calls return 401 JSON.
Reviewer subagent → fix → /log-ai → /phase-done.
```

---

## Phase 3 — Editor, toolbar & autosave

```
Read PLAN.md F2–F4, §6 editor UX, and CLAUDE.md hard rules 2–4. Phase 3.

Build:
1. components/editor/Editor.tsx ("use client"): useEditor({ extensions: editorExtensions, content: initialContent, immediatelyRender: false, editable: canEdit }). Prose styling via typography classes. Placeholder text when empty (use CSS on the empty first paragraph — do not add a new package unless it's already in StarterKit).
2. components/editor/Toolbar.tsx: Bold, Italic, Underline, H1, H2, H3, Paragraph, Bullet list, Numbered list, Undo, Redo. Active state reflects selection (use useEditorState for re-render efficiency). aria-labels + tooltips with shortcuts. Hidden/disabled for viewers.
3. Autosave hook: debounce 800 ms on editor update → PATCH content; one request in flight at a time (queue the latest); status indicator "Saving… / Saved · just now / Couldn't save — Retry". Also save on blur and warn on beforeunload if unsaved.
4. Editable title in header for owner (save on blur/Enter, Escape cancels, validation message); static for others.
5. Viewer: read-only editor + banner "You have view-only access. Ask {ownerName} for edit access."
6. Server page /docs/[id] loads doc + role and passes them to the client editor.

Acceptance: type text with bold/italic/underline/H2/lists → refresh → identical formatting; Carol (viewer) cannot type and a forced PATCH returns 403; no hydration warnings in the console.
Reviewer subagent → fix → /log-ai → /phase-done.
```

---

## Phase 4 — Sharing

```
Read PLAN.md F6–F8 and the access matrix. Phase 4. Use /new-api-route.

Build:
1. Routes (owner only): GET /api/documents/[id]/shares (members with name, email, role), POST (upsert { email, role }), DELETE /api/documents/[id]/shares/[userId]; GET /api/users (id, name, email) for the picker.
2. Validation: unknown email → 404 "No user with that email" (seeded users only — say so in UI); sharing with yourself/owner → 400; invalid role → 400.
3. ShareDialog component (owner only, opened from editor header): email input with datalist of seeded users, role select (Viewer/Editor), "Share" button; members list showing Owner row + each member with role dropdown (change = POST upsert) and Remove button; inline errors; optimistic UI with rollback on error.
4. Add access tests for any new action and validation tests for shareInput.

Acceptance: log in as Bob, share "Meeting notes" with Carol as Editor → switch to Carol → appears under Shared with me with Editor badge and she can edit → Bob changes her to Viewer → she becomes read-only after refresh → Bob removes her → doc disappears and direct URL gives 404.
Reviewer subagent → fix → /log-ai → /phase-done.
```

---

## Phase 5 — File import

```
Read PLAN.md §0 and §5 (file import spec) carefully. Phase 5.

Build in this order and checkpoint between them: .txt (required) → .md → STOP and tell me the time/status → .docx only if I say go (Tier 3, first thing we cut). The UI accept list, helper text and README must list only the types actually shipped.

Build:
1. lib/import/convert.ts — `fileToDocument({ filename, bytes }): { title, content }` or throws ImportError(code, message). Rules exactly per §5: extension allow-list, 2 MB cap, empty-file check, .docx PK magic-byte check; .txt → escape HTML → paragraphs on blank lines (single newlines → hard breaks); .md → marked → generateJSON(editorExtensions); .docx → mammoth.convertToHtml({ buffer }, { styleMap: ["u => u"] }) → generateJSON. Title from filename.
2. POST /api/import (Node runtime): requireUser → formData → validate → convert → createDocument → return { id }. Map ImportError codes to 400/413/415.
3. UI: "Import file" button on dashboard (hidden file input, accept=".txt,.md,.markdown,.docx"), helper text "Supports .txt, .md, .docx up to 2 MB", client-side size/type pre-check, uploading state, navigate to the new doc on success, error banner on failure.
4. lib/import/convert.test.ts — txt paragraphs; md headings + lists + bold survive; `<script>` in md is not present in output JSON; HTML in .txt is escaped text not markup; unsupported extension rejected; empty and >2 MB rejected. For .docx, create a tiny fixture with a heading + bold at test time if feasible, otherwise test the magic-byte rejection path only and note it.

Acceptance: importing a real .docx with headings/bullets/bold produces a matching editable doc; a .pdf shows "Unsupported file type"; a 3 MB file shows the size error.
Reviewer subagent → fix → /log-ai → /phase-done.
```

---

## Phase 6 — Hardening & tests

```
Phase 6. Goal: make what exists robust, not add features.

1. Run the qa-verifier subagent for Phases 1–5 and fix every FAIL.
2. Error handling pass: every fetch in the UI handles non-2xx with the API's error.message; app/error.tsx and app/not-found.tsx exist and look intentional; loading.tsx for dashboard and editor.
3. Autosave edge cases: rapid typing, offline (shows Couldn't save + Retry), navigating away mid-save.
4. Accessibility pass on toolbar, dialogs (focus trap/escape to close), buttons.
5. Make sure tests cover: access matrix, import conversion, validation schemas. Add any missing high-value case; no snapshot tests.
6. Run the reviewer subagent over the whole codebase (`git diff <first-commit>..HEAD`), fix critical/major.

Acceptance: /verify and `npm run build` green; qa-verifier unhappy paths PASS. Then print the PLAN.md §7b LIVE PRODUCTION CHECK as a checklist for me to run after deploy.
/log-ai → /phase-done.
```

---

## Phase 7 — Production deploy & QA

```
Phase 7. I have pushed to GitHub and Vercel is connected with DATABASE_URL and SESSION_SECRET set for Production.

1. Tell me the exact commands to run migrations and seed against the production DATABASE_URL from my machine (without printing the secret), or add a safe one-off script. Do not read .env files.
2. Write the manual QA checklist into README (section "Manual test plan") — two-browser flow: Alice + Bob/Carol, create, format, refresh, share as viewer/editor, revoke, import each file type, error cases.
3. After I run the PLAN.md §7b LIVE PRODUCTION CHECK on the live URL and report results, fix any production-only issues (env, runtime, cookie `secure`, body size). Phase 7 is done only when §7b passes 100%.
```

---

## Phase 8 — Docs & submission

```
Phase 8. Write the submission docs from the actual code and AI_LOG.md — do not claim anything that isn't implemented.

1. README.md: what it is, live URL placeholder, seeded accounts table, quick start (clone, env, db:migrate, db:seed, dev), scripts, supported file types + limits, manual test plan, known limitations, tech stack.
2. ARCHITECTURE.md (≤ 1.5 pages): diagram (ASCII), data model, access model table, key decisions & trade-offs (JSON storage, server-side import through schema, mock signed-cookie auth, last-write-wins, Drizzle over Prisma, no file storage), what I'd build next with 2–4 hours (ranked).
3. AI_WORKFLOW.md (≤ 1 page) from AI_LOG.md: tools used and for what; where AI materially sped things up; concrete things changed/rejected (keep the specific examples); how correctness/UX/reliability were verified (tests, reviewer subagent, QA subagent, manual two-browser test, hooks enforcing typecheck/format). Practical, not boastful.
4. SUBMISSION.md: exact list of files/links included; what works; what's incomplete; next 2–4 hours.
5. VIDEO_URL.txt with a placeholder line.
6. A 3–5 minute video script outline in VIDEO_SCRIPT.md (not submitted unless I choose): 0:00 problem & scope → 0:30 live demo main flow → 2:00 sharing as two users → 2:45 import → 3:15 key decisions & cuts → 4:00 AI workflow → 4:40 wrap.
```

---

## Stretch (only after Phase 7 passes)

```
Stretch S1: add "Export as Markdown" to the editor header (any role). Convert Tiptap JSON → Markdown on the client (write a small serializer for the nodes/marks we support: paragraph, heading 1–3, bullet/ordered list, bold, italic, underline → <u>, hard break). Download as <title>.md. Add a unit test for the serializer. Keep it under 20 minutes; if it grows, stop and tell me.
```

---

## Handy one-liners during the build
- "Explain this diff in 5 bullets as if for my walkthrough video."
- "What's the riskiest part of what you just wrote? How would it fail in production?"
- "Before implementing, check the current docs for <API> via Context7 and tell me if anything differs from what you planned."
- "Use the reviewer subagent on the last commit."
- "We're at <time>. Given PLAN.md budgets, what should I cut?"
