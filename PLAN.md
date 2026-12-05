# PLAN.md — Ajaia Docs (lightweight collaborative editor)

> Single source of truth for scope, architecture and phases. Claude reads this before every phase.
> If a decision changes, update the **Decisions log** at the bottom — never silently diverge.

---

## 1. Goal

Ship a small, _working, deployed_ Google-Docs-inspired editor that demonstrates:
document creation/editing with rich text, file import, owner→user sharing, persistence,
and clean engineering (validation, tests, docs) — inside a 4–6 hour timebox.

**Guiding principle:** depth in the core flow over breadth. Every feature that ships must work end-to-end on the live URL.

---

## 0. Priority tiers & cut rules (read first)

**Tier 1 — cannot fail** (all must work on the live URL)
create · rich-text edit · save/reload · rename · share · owned-vs-shared · server-side authorization · deploy · ≥1 meaningful test (access matrix) · basic validation/error messages

**Tier 2** — .txt import · .md import · viewer/editor roles · extra tests · loading/empty/error-state polish

**Tier 3** — .docx import · role-change/revoke UI polish · Markdown export · "last edited by" metadata

**Cut order when behind:** .docx → export → role-change/revoke polish → last-edited metadata → .md import.
**Rules:**

- Any feature eating >1.5× its budget gets cut, not finished.
- Any library/API problem > 10 min → stop, propose a cut or simpler approach.
- Never polish mock auth beyond the Phase 1 version.
- Editor quality beats sharing extras.
- At **3h45m** stop feature work → P7/P8.

---

## 2. Scope

### In scope (must ship)

| #   | Capability         | Definition of done                                                                                                                                                                                                          |
| --- | ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F1  | Create document    | "New document" button creates "Untitled document" and opens the editor                                                                                                                                                      |
| F2  | Rename             | Inline title edit in editor header; owner-only; 1–200 chars, trimmed                                                                                                                                                        |
| F3  | Rich-text editing  | Toolbar: Bold, Italic, Underline, H1, H2, H3, Bullet list, Numbered list, Undo/Redo + keyboard shortcuts                                                                                                                    |
| F4  | Save & reopen      | Debounced autosave (~800 ms) + "Saving… / Saved / Error" indicator; content survives refresh                                                                                                                                |
| F5  | File import        | Upload `.txt` (Tier 2, required) and `.md` (Tier 2) — `.docx` is Tier 3, built last (≤ 2 MB) → new editable document owned by uploader; formatting preserved where possible. UI/README list only the types actually shipped |
| F6  | Sharing            | Owner shares by email with a seeded user as **Viewer** or **Editor**; can change role or revoke                                                                                                                             |
| F7  | Owned vs shared    | Dashboard tabs: **My documents** / **Shared with me**; shared rows show owner + role badge                                                                                                                                  |
| F8  | Access enforcement | Every API route checks access server-side; viewer = read-only editor; non-member = 404                                                                                                                                      |
| F9  | Mock auth          | 3 seeded users; "Sign in as…" screen; HMAC-signed session cookie; user switcher in header                                                                                                                                   |
| F10 | Quality            | zod validation, consistent error JSON, meaningful Vitest tests, README + architecture + AI notes                                                                                                                            |

### Stretch (only if F1–F10 are done and deployed)

- S1: Export document as Markdown (`.md` download).
- S2: "Last edited by X, 2 min ago" on dashboard rows.

### Explicitly out of scope (state in README)

Real-time co-editing (CRDT/Yjs), presence cursors, comments/suggestions, version history,
real authentication/OAuth, images/tables in documents, PDF import, folders, search, mobile-optimised layout.

---

## 3. Stack (pinned — do not substitute)

| Layer          | Choice                                                                                                    | Notes                                                                                                            |
| -------------- | --------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Framework      | Next.js 16 (App Router) + TypeScript (strict)                                                             | Route Handlers for API; Server Components for data reads                                                         |
| UI             | Tailwind CSS v4 + `@tailwindcss/typography`                                                               | Minimal custom components; no UI kit needed                                                                      |
| Editor         | Tiptap v3: `@tiptap/react`, `@tiptap/pm`, `@tiptap/starter-kit`                                           | StarterKit v3 already includes Underline + Link — **do not** install them separately. `immediatelyRender: false` |
| HTML→JSON      | `@tiptap/html` `generateJSON` (server)                                                                    | Same extension list as editor ⇒ schema strips unsupported markup                                                 |
| DB             | Neon Postgres (free)                                                                                      | Provisioned via Vercel Marketplace → `DATABASE_URL`                                                              |
| ORM            | Drizzle ORM (`drizzle-orm` 0.45.x stable) + `drizzle-kit` + `@neondatabase/serverless` (neon-http driver) | **Not Prisma** — `npm i prisma` installs a Prisma 8 RC with a different API                                      |
| Import parsers | `mammoth` (.docx→HTML), `marked` (.md→HTML), plain text → paragraphs                                      | Server-side only                                                                                                 |
| Validation     | `zod`                                                                                                     | Every request body/param                                                                                         |
| Tests          | Vitest                                                                                                    | Unit tests on pure logic; no DB needed                                                                           |
| Hosting        | Vercel Hobby                                                                                              | Node runtime for all routes (not Edge)                                                                           |

---

## 4. Architecture

```
Browser
 ├─ /login                 Sign in as seeded user (server action sets signed cookie)
 ├─ /                      Dashboard (Server Component) — tabs: My documents | Shared with me
 └─ /docs/[id]             Editor page: server loads doc + access → <Editor/> client component

Next.js Route Handlers (Node runtime)
 ├─ GET    /api/documents                 list owned + shared (with role, owner name)
 ├─ POST   /api/documents                 create blank
 ├─ GET    /api/documents/[id]            fetch (requires any access)
 ├─ PATCH  /api/documents/[id]            { title? , content? }  title: owner; content: owner|editor
 ├─ DELETE /api/documents/[id]            owner only
 ├─ GET    /api/documents/[id]/shares     owner only
 ├─ POST   /api/documents/[id]/shares     { email, role } owner only (upsert)
 ├─ DELETE /api/documents/[id]/shares/[userId]   owner only
 ├─ POST   /api/import                    multipart file → new document
 └─ GET    /api/users                     seeded users (for share picker)

lib/
 ├─ db/schema.ts           Drizzle tables
 ├─ db/index.ts            neon-http client
 ├─ auth/session.ts        sign/verify cookie, getCurrentUser(), requireUser()
 ├─ access.ts              getAccess(), can() — PURE, unit-tested
 ├─ validation.ts          zod schemas
 ├─ import/convert.ts      file → Tiptap JSON — PURE-ish, unit-tested
 ├─ editor/extensions.ts   shared Tiptap extension list (client + server)
 └─ http.ts                jsonError(), handle() wrapper → consistent errors
```

### Data model (Drizzle / Postgres)

```
users            id uuid pk, email text unique, name text, created_at
documents        id uuid pk, title text not null default 'Untitled document',
                 content jsonb not null (Tiptap JSON), owner_id uuid fk users,
                 created_at, updated_at, updated_by uuid fk users null
document_shares  document_id fk documents on delete cascade, user_id fk users,
                 role text check in ('viewer','editor'), created_at,
                 primary key (document_id, user_id)
```

Indexes: `documents(owner_id)`, `document_shares(user_id)`.

### Access model (single source of truth: `lib/access.ts`)

| Action         | owner | editor | viewer   | none     |
| -------------- | ----- | ------ | -------- | -------- |
| View           | ✅    | ✅     | ✅       | ❌ (404) |
| Edit content   | ✅    | ✅     | ❌ (403) | ❌       |
| Rename         | ✅    | ❌     | ❌       | ❌       |
| Share / revoke | ✅    | ❌     | ❌       | ❌       |
| Delete         | ✅    | ❌     | ❌       | ❌       |

Non-members get **404, not 403** (don't leak existence).

### Error contract

All API errors: `{ "error": { "code": "VALIDATION_ERROR" | "UNAUTHENTICATED" | "FORBIDDEN" | "NOT_FOUND" | "PAYLOAD_TOO_LARGE" | "UNSUPPORTED_FILE" | "INTERNAL", "message": string, "details"?: unknown } }`
with matching HTTP status. UI shows `message` in a toast/inline banner.

### Key decisions (why)

- **Tiptap JSON in `jsonb`** — lossless round-trip of formatting; HTML is derived, not stored.
- **Import converts to JSON on the server** through the same schema — imported and typed docs are identical shapes, and unsupported/malicious markup is dropped by the schema.
- **Mock auth with signed cookie** — brief allows simulated users; HMAC prevents trivial cookie tampering; real auth is a documented next step.
- **Last-write-wins autosave** — honest trade-off vs. CRDT; documented. (Optional: send `updatedAt`, return 409 on stale write — only if time.)
- **No file storage service** — files are converted, not stored, so no Blob/S3; upload capped at 2 MB (Vercel function body limit is 4.5 MB).
- **Drizzle over Prisma** — Prisma's npm `latest` is a v8 RC with a new API; Drizzle 0.45 is stable and lightweight on serverless.

---

## 5. File import spec

- Accepted: `.txt`, `.md`, `.markdown`, `.docx`. Check **extension + size**; for .docx also verify ZIP magic bytes `PK`.
- Max 2 MB → `413 PAYLOAD_TOO_LARGE`. Empty file → `400 VALIDATION_ERROR`. Other types → `415 UNSUPPORTED_FILE`.
- `.txt` → split on blank lines → paragraphs (escape HTML first).
- `.md` → `marked` → HTML → `generateJSON`.
- `.docx` → `mammoth.convertToHtml({ buffer })` (+ style map `u => u` to keep underline) → `generateJSON`.
- Title = filename without extension (trimmed, max 200).
- UI states supported types + size next to the upload button, and in README.

---

## 6. UX notes

- Header: app name · current user switcher (avatar initials + "Switch user") .
- Dashboard: "New document" + "Import file" buttons; tabs with counts; rows: title, owner (for shared), role badge, updated time; empty states with a call to action.
- Editor: back link, editable title (owner) / static title (others), Share button (owner), save indicator, toolbar with active states, read-only banner for viewers.
- Share dialog: email select/input of seeded users, role select, list of current members with role change + remove; disallow sharing with self/owner; clear error messages.
- Keyboard: Ctrl/Cmd+B/I/U work via Tiptap defaults.

---

## 7. Testing strategy

- `lib/access.test.ts` — full matrix above (owner/editor/viewer/none × each action). **Primary "meaningful test".**
- `lib/import/convert.test.ts` — txt paragraphs, md headings/lists/bold, unsupported extension rejected, empty file rejected, HTML injection in .txt is escaped / `<script>` dropped from md.
- `lib/validation.test.ts` — title trimming/limits, share payload (bad email, bad role).
- Manual E2E checklist (in README) run on the **live URL** with two browsers / two users.
- Optional: Playwright smoke (login → create → type bold → reload → still bold).

## 7b. LIVE PRODUCTION CHECK (the real acceptance test — run on the deployed URL)

```
Alice:  login · create doc · rename · bold · heading · bullet list · refresh → formatting survives · share with Bob as Editor · share with Carol as Viewer
Bob:    login · doc in "Shared with me" (Editor badge) · open · edit · refresh → changes persist · cannot rename/share
Carol:  login · can open · cannot edit (UI + API) · cannot rename · cannot share
Stranger doc URL (no access) → 404 page
Import: .txt works · .md works · .docx works IF shipped · unsupported type rejected · >2 MB rejected
```

---

## 8. Phases, budget & acceptance criteria

| Phase                    | Budget   | Output                                                                                        | Accept when                                                                                                |
| ------------------------ | -------- | --------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| P0 Setup                 | 25 min   | Scaffold, deps, agent config, Neon via Vercel, **empty app deployed**                         | Live URL shows Next page; `npm run verify` passes                                                          |
| P1 Data + auth           | 30 min   | Schema, migration, seed (3 users + 2 docs incl. 1 shared (per §9)), session, /login, switcher | Can sign in as each user; seed idempotent                                                                  |
| P2 Documents + dashboard | 35 min   | CRUD API, dashboard tabs, create/rename/delete                                                | Create → appears in My documents; shared doc appears for recipient                                         |
| P3 Editor                | 50 min   | Tiptap editor, toolbar, autosave, viewer read-only                                            | Formatting persists after refresh; viewer cannot edit (UI + API 403)                                       |
| P4 Sharing               | 35 min   | Shares API + dialog, role change, revoke                                                      | Alice shares → Bob sees it in Shared with me with role; revoke removes it                                  |
| P5 Import                | 30 min   | /api/import + UI                                                                              | .txt/.md/.docx become formatted docs; bad files show clear errors                                          |
| P6 Tests + hardening     | 30 min   | Vitest suite, error handling pass, empty/loading states                                       | `npm run verify` + build green; qa-verifier unhappy paths PASS (reviewer findings fixed, but not the gate) |
| P7 Deploy + prod QA      | 20 min   | Migrations + seed on prod                                                                     | **§7b Live production check passes 100%**                                                                  |
| P8 Docs + submission     | 45 min   | README, ARCHITECTURE, AI_WORKFLOW, SUBMISSION, VIDEO_URL.txt, screenshots                     | All deliverables present; video recorded                                                                   |
| Stretch                  | ≤ 20 min | S1 Markdown export                                                                            | Only if P7 passed                                                                                          |

**Hard rule:** at the 3h45m mark, stop feature work and go to P7/P8.

---

## 9. Seeded accounts (for reviewers)

| Name         | Email            | Notes                                                          |
| ------------ | ---------------- | -------------------------------------------------------------- |
| Alice Owner  | alice@ajaia.test | Owns "Q1 Roadmap" (shared with Bob as editor, Carol as viewer) |
| Bob Editor   | bob@ajaia.test   | Owns "Meeting notes"                                           |
| Carol Viewer | carol@ajaia.test | Owns nothing initially                                         |

---

## 10. Risks & mitigations

| Risk                                             | Mitigation                                                                                                                        |
| ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| Deploy breaks late                               | Deploy in P0; redeploy after every phase                                                                                          |
| Library version drift / AI writing outdated APIs | Pinned stack above; Next.js `AGENTS.md` docs; Context7 MCP; reject code that imports `@tiptap/extension-underline` or `@prisma/*` |
| Hydration errors with Tiptap                     | `immediatelyRender: false`, editor in client component                                                                            |
| Next 16 Cache Components + cookies               | Disable `cacheComponents` if enabled by scaffold; pages are dynamic                                                               |
| Autosave races                                   | Debounce + in-flight guard + last-write-wins; documented                                                                          |
| Scope creep                                      | Out-of-scope list; stretch only after P7                                                                                          |

---

## 11. Deliverables checklist

- [ ] Source code (zip in Drive + GitHub link)
- [ ] README.md (setup, env, scripts, supported files, seeded users, manual test checklist, known limitations)
- [ ] ARCHITECTURE.md
- [ ] AI_WORKFLOW.md (built from AI_LOG.md)
- [ ] SUBMISSION.md (exact contents; working / incomplete / next 2–4h)
- [ ] Live URL
- [ ] VIDEO_URL.txt (3–5 min unlisted Loom)
- [ ] screenshots/ (dashboard, editor, share dialog, import)

---

## 12. Decisions log

| Time | Decision                                                                                                                                                                                                                                                                                          | Reason                                                                                                                                                                                                 |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| T+0  | Drizzle + Neon instead of Prisma                                                                                                                                                                                                                                                                  | Prisma npm latest = v8 RC with new API                                                                                                                                                                 |
| T+0  | Mock auth (signed cookie)                                                                                                                                                                                                                                                                         | Brief allows; time better spent on core                                                                                                                                                                |
| T+0  | Import converts, doesn't store files                                                                                                                                                                                                                                                              | No storage service needed; within 4.5 MB body cap                                                                                                                                                      |
|      |                                                                                                                                                                                                                                                                                                   |                                                                                                                                                                                                        |
| T+0  | Adopted priority tiers (§0) + live prod check (§7b) as acceptance; .docx moved to Tier 3                                                                                                                                                                                                          | External review: protect core flow, cut docx first                                                                                                                                                     |
| P0   | Disabled `cacheComponents` (and `partialPrefetching`, which requires it per Next 16.5 docs) that create-next-app enabled                                                                                                                                                                          | Pages read a session cookie on every request; simpler to keep them dynamic for this scope                                                                                                              |
| P0   | Bumped `@types/node` ^20 → ^24                                                                                                                                                                                                                                                                    | vitest 5 peer-requires `@types/node` ^22 or ≥24; matches local Node 24                                                                                                                                 |
| P0   | `typecheck` script = `next typegen && tsc --noEmit`                                                                                                                                                                                                                                               | Next 16 route types (`LayoutProps`) only exist after typegen; plain tsc fails on a fresh checkout                                                                                                      |
| P1   | §8 P1 seed count corrected to 2 docs                                                                                                                                                                                                                                                              | §9 + Phase 1 prompt define only "Q1 Roadmap" and "Meeting notes"; Carol owns nothing initially                                                                                                         |
| P1   | Session token has no server-side expiry (cookie maxAge only)                                                                                                                                                                                                                                      | Mock auth — not polishing per §0; listed as a known limitation for README                                                                                                                              |
| P3   | Content PATCH/POST validated against the real editor schema (`getSchema` + `Node.check()`); `@tiptap/core` declared explicitly (already installed via StarterKit, same version)                                                                                                                   | Phase-2 deferral; rejects unknown nodes/marks/invalid nesting with 400. Empty `doc` (no blocks) is now invalid                                                                                         |
| P3   | Autosave only on user transactions (`transaction.docChanged`), never for viewers                                                                                                                                                                                                                  | StarterKit TrailingNode mutates the doc after load → otherwise viewers 403 and opening a doc bumps `updatedAt`                                                                                         |
| P3   | Toolbar uses `role="group"` (not `toolbar`); placeholder via CSS `:has()` instead of a Placeholder extension                                                                                                                                                                                      | No roving tabindex implemented; Placeholder lives in an undeclared package (`@tiptap/extensions`)                                                                                                      |
| P4   | No new access `Action`: list/add/change/remove shares all map to `share` (owner only); DELETE share is idempotent (204)                                                                                                                                                                           | Matrix already covers it; "already removed" is the desired end state and keeps optimistic rollback simple                                                                                              |
| P4   | Save rejected with 401/403/404 → terminal `blocked` state in the save queue (no retries, editor locked, banner with Reload / Back)                                                                                                                                                                | No live sync: a stale tab only learns its access changed on save; retrying could never succeed, so never loop                                                                                          |
| P4   | "← All documents" uses `<Link onNavigate>` + `saveNow()` (3 s cap) and confirms if the save failed/timed out; autosave lives in a `DocSessionProvider` context                                                                                                                                    | Closes the P3 risk of silently dropping the last edit on client navigation; Ctrl/Cmd-click still opens a new tab                                                                                       |
| P4   | Known limitation (README in P8): mock-auth cookie is shared across tabs — switching user in one tab makes another tab's next save run as the new user (wrong `updatedBy`, or a misleading "no longer have access")                                                                                | Per §0, mock auth is not polished; a real fix needs per-tab session identity                                                                                                                           |
| P5   | Every editor exit (back link, header "Ajaia Docs", Switch user) goes through one `confirmLeave()` in `DocSessionProvider` (`GuardedLink`, `SwitchUserButton`); Switch user saves _before_ sign-out. If the user accepts leaving unsaved, the pending edit is discarded                            | One guard, no copies; signing out first made the unmount save 401. Browser Back/Forward can't be cancelled in the App Router → best-effort (keepalive unmount flush + beforeunload); README limitation |
| P5   | `.txt` import builds Tiptap JSON directly (text nodes + `hardBreak`) instead of "escape HTML → HTML → generateJSON"                                                                                                                                                                               | Same guarantee (markup stays literal) with no escaping step to get wrong                                                                                                                               |
| P5   | `happy-dom` declared as an explicit dependency (was only a transitive peer of `@tiptap/html/server`)                                                                                                                                                                                              | Server-side `generateJSON` needs it; don't rely on peer auto-install                                                                                                                                   |
| P5   | `.docx` shipped (Tier 3, user said go with a 15-min cap; done in ~5): PK check, mammoth `u => u`, images skipped; fixture built at test time by `scripts/sample-docx.ts` (jszip devDependency), also writes `samples/sample.docx`                                                                 | Real Word file not needed in the repo; tests and the sample come from the same builder                                                                                                                 |
| P5   | Import hardening: .docx expansion capped at 20 MB by inflating entries with `zlib` `maxOutputLength` (not trusting declared sizes); text decoded as strict UTF-8 or UTF-16 with BOM; NUL/control chars stripped; "no readable text" → 400; early 413 on `Content-Length`; title via `titleSchema` | Reviewer: zip bomb could OOM the function; UTF-16/NUL caused a 500 from Postgres; image/script-only files created blank docs                                                                           |
| P6   | Imported content is capped at 1 MB − 128 KB of Tiptap JSON (shares `MAX_JSON_BYTES` with the save path) → 413                                                                                                                                                                                      | Reviewer: a 1.2 MB .txt (under the 2 MB file cap) converted to >1 MB JSON, so every later autosave hit the 1 MB body cap and the doc could never be saved                                               |
| P6   | Kept `app/loading.tsx` and `app/docs/[id]/loading.tsx` although streaming makes the not-found page and the signed-out redirect respond HTTP 200 (UI still correct)                                                                                                                                  | Loading states were required; §7b checks the 404 *page*, and API routes still return real 404s. Logged in README known limitations                                                                     |
| P6.5 | Editor page uses its own Docs-style top bar (back, title, save pill, access avatars, Share/role, account menu) instead of the global header                                                                                                                                                       | Document-first layout; the account menu keeps Switch user reachable, and it still goes through the leave guard                                                                                          |
| P6.5 | Top-bar access avatars: the owner sees everyone; editors/viewers see only the owner and themselves                                                                                                                                                                                                  | Listing members is the owner-only `share` action (§4); the reviewer caught the first version leaking it                                                                                                 |
| P6.5 | Menus and confirm use native `popover` / `<dialog>`; dashboard delete moved from `window.confirm` to a styled dialog. The leave-unsaved prompt stays `window.confirm`                                                                                                                                | No component-library dependency; focus/Esc/top layer come from the browser. The leave prompt is awaited by the save logic, so it was left alone                                                        |
| P7   | `npm run db:reset-demo`: deletes all documents and shares, then runs the shared idempotent `seedDemo()` (seed logic moved to `scripts/seed-demo.ts`); users kept; prints only the DB host and requires typing `reset` (`--yes` to skip) | Local and prod share one Neon DB and reviewers will change the demo data; this restores a clean state before submission without risking an accidental wipe                                               |
