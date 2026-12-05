# AI workflow

Source: [AI_LOG.md](AI_LOG.md), written at the end of each phase.

## Tools and what they did

- **Claude chat:** pre-build research on current stack versions and limits; drafted PLAN.md, CLAUDE.md and the phased prompts.
- **A second model (GPT):** independent review of PLAN.md before any code.
- **Claude Code** (Opus for planning, building and review; Sonnet for the QA subagent): every phase started in plan mode, needed my approval and ended with `npm run verify`.
- **Project setup in `.claude/`:** a `reviewer` subagent (read-only diff review against PLAN.md), a `qa-verifier` subagent (acceptance and unhappy paths), skills (`/new-api-route`, `/verify`, `/log-ai`, `/phase-done`) and hooks: Prettier after every edit, `tsc` before a turn can end, and a block on reading `.env*`.
- **MCP servers:** Next.js DevTools and Context7 (docs for the installed versions), Playwright (browser testing), Neon.

## Where it sped things up

Scaffolding the data layer, API routes and tests, plus browser-driven QA. My per-phase estimates in the log add up to roughly 7 hours saved, about 2 hours of it in the UI polish. The bigger gain was catching bugs I wouldn't have found in a timebox.

## What I changed or rejected (specific catches)

- **Prisma 8 RC trap:** `npm i prisma` was installing a Prisma 8 release candidate with a different API → switched to Drizzle 0.45 and banned `prisma` in CLAUDE.md and the permission deny-list.
- **Separate Underline extension rejected:** Tiptap StarterKit v3 already includes Underline and Link, and installing them again causes duplicate warnings.
- **Env-dependent test failures:** the reviewer reported failing tests that I couldn't reproduce (29/29 passed). It was Vitest run from a lowercase `/d/` drive path on Windows, not the environment or the code.
- **`retry()` vs `reset()`:** the reviewer suggested `reset()` for `app/error.tsx`. The installed Next 16.5 docs show `retry()`, so I used the docs, not memory.
- **Save-on-open bug (browser testing):** StarterKit's TrailingNode changes the document right after load. Viewers fired a 403 autosave and a false "Leave site?" prompt, and editors bumped `updatedAt` just by opening a doc. Now it saves only on user transactions that change the doc, and never for viewers.
- **.docx decompression bomb:** a small zip could expand enough to crash the function → each entry is inflated with zlib `maxOutputLength` (20 MB total), and declared sizes aren't trusted.
- **Import that produced an unsaveable document:** a valid 1.2 MB `.txt` became more than 1 MB of JSON, so every later autosave hit the body limit → import now rejects with 413 when converted content exceeds 1 MB − 128 KB.
- **Avatar member-list leak:** the access avatars added in UI polish fetched the full member list for every role, exposing owner-only data to editors and viewers → non-owners see only the owner and themselves.
- **Second-model plan review:** kept the priority tiers and cut order, moving .docx to Tier 3, and the live two-user check as the real acceptance test. Rejected moving tests to Tier 2 (the brief requires a meaningful test). Kept the HMAC cookie but banned further auth polish.
- **Also mine:** I stopped the Phase 2 attempt and had it re-planned, and rejected the Phase 3 plan until it validated content against the editor schema. The model also branched UI on error-message text, which I replaced with a typed `reason`.

## How correctness, UX and reliability were verified

- **103 Vitest tests:** the full access matrix, cookie tamper cases, save-queue races (fake timers), schema validation, import conversion (including XSS, UTF-16 and zip bombs) and share-route guards. They run with no DB or env vars.
- **Reviewer subagent after every phase:** each major finding was fixed; minors were fixed or recorded as README limitations.
- **qa-verifier:** every unhappy path (401/403/404/400/413/415) returns the agreed error shape.
- **Two-user Playwright tests** with isolated browser contexts. Alice demotes Bob mid-edit: his next keystroke locks the editor with exactly one 403 and no retry loop. Revoke → direct URL 404. Fast typing with 1.5 s latency keeps at most one PATCH in flight.
- **Live production check** (PLAN §7b): I ran the full two-browser checklist on the deployed URL after a clean `db:reset-demo`, and every item passed.
- **Hooks** kept formatting and types correct on every turn; `npm run verify` and `npm run build` were green at every commit.
