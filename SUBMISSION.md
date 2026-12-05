# Submission: Ajaia Docs

## Links

- **Live app:** https://document-editor-olive.vercel.app/ (sign in as any demo account; see README → Demo accounts)
- **GitHub:** https://github.com/ZeeJ935/Document-editor
- **Video walkthrough:** https://drive.google.com/file/d/18ri1WTN2x38UGakCvN4DVaAPHaJFFaus/view?usp=sharing (also in `VIDEO_URL.txt`)

## Google Drive folder contents

| Item                     | Notes                                                                                                                                                                                                                                        |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ajaia-docs-source.zip`  | Built with `npm run package:submission` (`git archive -o ajaia-docs-source.zip HEAD`), so it holds committed files only: no `node_modules`, `.next`, `.env*` secrets or `.git` folder. `.env.example` is included; it has placeholders only. |
| `README.md`              | Setup, demo accounts, 60-second reviewer path, import rules, manual test plan, known limitations                                                                                                                                             |
| `ARCHITECTURE.md`        | Diagram, data model, access model, decisions and trade-offs, next steps                                                                                                                                                                      |
| `AI_WORKFLOW.md`         | How AI was used, what was changed or rejected, how it was verified                                                                                                                                                                           |
| `SUBMISSION.md`          | This file                                                                                                                                                                                                                                    |
| `VIDEO_URL.txt`          | Link to the walkthrough video                                                                                                                                                                                                                |
| `screenshots/`           | Sign-in, dashboard, owner editor, viewer editor, share dialog, import                                                                                                                                                                        |
| Live URL and GitHub link | At the top of this file and of README.md                                                                                                                                                                                                     |

`PLAN.md` (plan and decisions log) and `AI_LOG.md` (per-phase AI log) are inside the zip.

## What works

All of it was verified on the live URL with two browsers (PLAN §7b checklist, 100% pass).

- **Documents:** create, rename (owner), delete (owner), dashboard with **My documents** / **Shared with me**, owner and role badge on shared rows.
- **Rich-text editor:** bold, italic, underline, H1–H3, bulleted and numbered lists, undo/redo, keyboard shortcuts, active toolbar states.
- **Persistence:** debounced autosave with a Saving / Saved / Retry indicator; content stored as Tiptap JSON and checked against the editor schema; every editor exit saves before leaving.
- **Sharing:** the owner invites a seeded user by email.
- **Import:** `.txt`, `.md`, `.docx` (≤ 2 MB) → new document; unsupported, oversized, empty or fake files get clear errors.
- **Server-side authorization** on every route; viewers get 403 on writes, non-members get 404; consistent JSON error shape.
- **Tests:** 103 Vitest tests; `npm run verify` (lint + typecheck + tests) green.

**Optional stretch item implemented: role-based sharing permissions beyond basic access.** Documents are shared as **Viewer** or **Editor**. The owner can change a member's role or revoke access from the share dialog. The rules are enforced on the server (viewer writes → 403, revoked user → 404). A tab whose access changed while open locks its editor and explains why, instead of retrying.

## What's incomplete

- Planned stretch items not built: **Markdown export** (S1) and **"last edited by"** on dashboard rows (S2). Rows show only the edit time.
- No real-time co-editing or conflict detection: **last write wins**.
- No automated browser (Playwright) test in the repo. Browser testing was done interactively through the Playwright MCP, and the PATCH title/content rule has no route-level test.
- Mock authentication only, with no session expiry or revocation.
- Full list: README → Known limitations.

## Next 2–4 hours

1. Stale-write protection: send `updatedAt`, return 409 if the server copy is newer, prompt to reload or overwrite.
2. Playwright smoke test in CI, plus route-level tests for the PATCH rule.
3. Markdown export.
4. "Last edited by" on dashboard rows (`updated_by` is already stored).
5. Per-tab session identity, or real auth.
