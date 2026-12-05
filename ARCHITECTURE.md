# Architecture

## Overview

```
Browser
 ├─ /login        Server Component; server action sets an HMAC-signed session cookie
 ├─ /             Dashboard (Server Component): My documents | Shared with me
 └─ /docs/[id]    Server loads doc + role → <Editor> client component (Tiptap)
                    └─ DocSessionProvider: save queue (800 ms debounce, 1 request in flight),
                       leave guard (save before back link / logo / Switch user)
        │ fetch JSON / multipart
        ▼
Next.js Route Handlers (Node runtime)
 /api/documents, /api/documents/[id], /api/documents/[id]/shares[/userId], /api/import, /api/users
   1. requireUser()            lib/auth/session.ts   → 401
   2. zod-validate input       lib/validation.ts     → 400 / 413
   3. getRole() + can()        lib/access.ts (pure)  → 404 non-member, 403 wrong role
   4. act                      lib/documents.ts, lib/shares.ts
   errors → { error: { code, message, details? } } via lib/http.ts
        │
        ▼
Drizzle ORM (neon-http) ──► Neon Postgres

Import: multipart file → lib/import/rules.ts (ext, ≤ 2 MB) → lib/import/zip.ts (.docx, capped inflate)
        → mammoth / marked / plain-text builder → generateJSON(lib/editor/extensions.ts)
        → schema check → size check (≤ 1 MB JSON) → new document owned by the uploader
```

`lib/editor/extensions.ts` is the only Tiptap extension list. The editor, the server-side import and the content validator (`lib/editor/validate.ts`) all use it, so they can't drift apart.

## Data model

```
users            id uuid pk · email unique · name · created_at
documents        id uuid pk · title (default 'Untitled document') · content jsonb (Tiptap JSON)
                 owner_id → users (cascade) · created_at · updated_at · updated_by → users (set null)
document_shares  (document_id, user_id) pk · role check in ('viewer','editor') · created_at
                 document_id → documents (cascade), user_id → users (cascade)
indexes          documents(owner_id), document_shares(user_id)
```

The owner isn't a row in `document_shares`. A single LEFT JOIN (`getDocumentWithAccess`) returns the document and the caller's role.

## Access model

| Action                       | Owner | Editor | Viewer | No access |
| ---------------------------- | ----- | ------ | ------ | --------- |
| View                         | ✅    | ✅     | ✅     | 404       |
| Edit content                 | ✅    | ✅     | 403    | 404       |
| Rename                       | ✅    | 403    | 403    | 404       |
| Share / change role / revoke | ✅    | 403    | 403    | 404       |
| Delete                       | ✅    | 403    | 403    | 404       |

Non-members get 404 rather than 403, so they can't learn that a document exists. A PATCH needs owner for `title` and editor for `content`. The matrix is unit-tested cell by cell (`lib/access.test.ts`). The share routes have guard tests with a mocked DB.

## Key decisions and trade-offs

- **Tiptap JSON in `jsonb`, never HTML.** Formatting round-trips without loss, and HTML is always derived. Every save is also checked against the real editor schema (`getSchema` + `Node.check()`), so unknown nodes, marks or invalid nesting get a 400 instead of being stored.
- **Import converts on the server through the same schema.** Imported and typed documents have the same shape, and unsupported or malicious markup (`<script>`, `javascript:` links) is dropped by the schema. Hardening came from review: `.docx` entries are inflated with a 20 MB `maxOutputLength` (zip-bomb guard), text is decoded as strict UTF-8 or UTF-16 with BOM, and converted JSON over 1 MB − 128 KB is rejected so that every imported document can be saved again.
- **Mock auth with a signed cookie.** The brief allows simulated users. HMAC-SHA256 stops anyone from editing the cookie to impersonate another user, which matters because server-side authorization is the core claim. There is deliberately nothing more (no expiry or revocation); see README → Known limitations.
- **Last write wins.** There is no CRDT or locking. The client queue debounces, keeps one request in flight and offers **Retry** after a failed save. A 401/403/404 puts it in a terminal _blocked_ state (editor locked, banner shown, no retry loop), so a stale tab whose access was revoked stops cleanly. Concurrent editors can still overwrite each other.
- **Drizzle over Prisma.** At build time `npm i prisma` installed a Prisma 8 release candidate with a different API. Drizzle 0.45 is stable, small and works over Neon's HTTP driver on serverless.
- **No file storage.** Uploads are converted and thrown away, so the app needs no Blob or S3 service. Uploads are capped at 2 MB, well under Vercel's 4.5 MB function body limit.
- **No component library.** Dialogs and menus use native `<dialog>` and `popover`, which give focus handling, Esc and the top layer for free.

## Next 2–4 hours (ranked)

1. **Stale-write protection:** send `updatedAt` with each save and return 409 when the server copy is newer, with a "reload / overwrite" prompt. This removes the silent overwrite in last-write-wins.
2. **Automated end-to-end tests:** a Playwright smoke test (sign in → format → reload → share → second user) in CI, plus route-level tests for the PATCH title/content rule.
3. **Markdown export** (stretch S1): Tiptap JSON → Markdown download.
4. **"Last edited by" on dashboard rows** (stretch S2): `updated_by` is already stored, so only the query and UI are missing.
5. **Per-tab session identity or real auth**, to fix the cross-tab Switch-user limitation.
