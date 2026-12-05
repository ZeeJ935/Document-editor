# AI_LOG.md — running log (source for AI_WORKFLOW.md)

Tools: Claude Code (Opus for planning/review, Sonnet for QA subagent), Claude chat for research & planning, MCP: Next.js DevTools, Context7, Playwright, Neon.

### Pre-build research & planning — 10:10
- **Asked AI to:** research current versions/limits of the planned stack and draft PLAN.md + agent setup.
- **AI produced:** stack verdicts, PLAN.md, CLAUDE.md, hooks, subagents, skills, phased prompts.
- **Kept:** Next.js 16 + Tiptap v3 + Neon + Vercel; phased plan with acceptance criteria.
- **Changed / rejected:** Dropped Prisma — `npm i prisma` now installs a Prisma 8 release candidate with a different API; switched to Drizzle. Rejected Supabase (free projects pause after 7 days idle — risky for a review link). Removed separate Underline extension (built into StarterKit v3). Capped uploads at 2 MB (Vercel 4.5 MB body limit).
- **Verified by:** checked npm dist-tags / official docs pages for each claim.
- **Time saved (est.):** ~45 min of debugging version mismatches.

### Plan review (second AI opinion) — 10:22
- **Asked AI to:** get an independent review of PLAN.md from a second model (GPT), then reconcile with Claude.
- **Kept:** priority tiers + explicit cut order; .docx moved to Tier 3; live two-user production check as the real acceptance test; "editor quality beats sharing extras".
- **Changed / rejected:** Rejected moving tests to Tier 2 (brief requires ≥1 meaningful test; access test is ~10 min). Kept the HMAC-signed session cookie (~15 lines; prevents cookie-edit impersonation, which matters when server-side auth is a selling point) but banned further auth polish. Reframed "don't follow pinned versions" into "keep pins, verify installed API, 10-min cap on library issues".
- **Verified by:** cross-checked each suggestion against the assignment brief's required deliverables.

### Phase 0 — Setup — 10:30
- **Asked AI to:** finish P0 setup (deps, scripts, Vitest, .env.example, typography plugin, placeholder home page, Prettier) on an "already scaffolded" app.
- **AI produced:** found the folder was NOT scaffolded → ran create-next-app into a temp dir and merged it in without touching kit files; then next.config, package scripts, vitest.config.ts, lib/sanity.test.ts, .env.example, .prettierrc, minimal page.
- **Kept:** pinned stack resolved as planned (Next 16.5, Tiptap 3.35, drizzle-orm 0.45.4, zod 4); no Prisma, no direct underline/link installs.
- **Changed / rejected:** Scaffold had `cacheComponents: true` + `partialPrefetching: true` → removed both (installed docs say partialPrefetching throws without cacheComponents). Dev install hit ERESOLVE (vitest 5 needs `@types/node` ≥22) → bumped to ^24 instead of `--legacy-peer-deps`. Plain `tsc --noEmit` failed on Next's generated `LayoutProps` global → typecheck script is now `next typegen && tsc --noEmit`.
- **Verified by:** `npm run verify` green (lint, typecheck, 1 test), `npm run build` green; checked versions in package.json and the Next config docs in node_modules.
- **Time saved (est.):** ~20 min

### Phase 1 — Data layer, seed & mock auth — 10:50
- **Asked AI to:** build Drizzle schema + migration, neon-http client, shared Tiptap extensions, idempotent seed, HMAC session cookie, http/access helpers with tests, /login and header switcher.
- **AI produced:** lib/db/*, drizzle/0000 migration, lib/auth/{token,session,actions,errors}.ts, lib/{access,http,users,validation}.ts, scripts/seed.ts, app/login, components/{Header,Avatar}; 29 tests (20-cell access matrix + getRole + token tamper cases).
- **Kept:** schema/migration as specified; pure sign/verify split out of session.ts so tamper resistance is unit-tested; seed loads `.env.local` via a first-import module (tsx doesn't load it).
- **Changed / rejected:** Checked installed APIs first (Tiptap `generateJSON` lives at `@tiptap/html/server`, drizzle 0.45 object-form `primaryKey`). Moved `SHARE_ROLES` into access.ts to avoid a duplicate type, schema imports it relatively (drizzle-kit can't resolve `@/`). Reviewer findings fixed: `.gitignore` re-ignored `.env.example` (Vercel CLI appended `.env*`), added `server-only` + React `cache()` on getCurrentUser, PLAN §8 doc count corrected to 2. Rejected reviewer "critical" (tests failing) — not reproducible, 29/29 pass repeatedly. Deferred server-side token expiry (no mock-auth polish; README limitation).
- **Verified by:** verify + build green; migrate applied; seed run twice → exactly 3 users / 2 docs / 2 shares; Playwright: signed in as Alice/Bob/Carol and switched; cookie httpOnly; forged/garbage cookie → 307 to /login. Fail-fast caught a too-short SESSION_SECRET in .env.local (user fixed).
- **Time saved (est.):** ~30 min

### Phase 2 — Documents API & dashboard — 11:00
- **Asked AI to:** build zod schemas, document data layer, GET/POST /api/documents + GET/PATCH/DELETE /api/documents/[id] per the access matrix, dashboard with owned/shared tabs, placeholder doc page + 404.
- **AI produced:** lib/{validation,documents,format,api-client}.ts, readJson + readable zod messages in lib/http.ts, 2 route files, dashboard (URL-driven tabs, no client state), New/Delete client buttons, RoleBadge, docs/[id] page, 404 + error pages; validation + format tests (44 total).
- **Kept:** single LEFT JOIN `getDocumentWithAccess` feeding the pure `getRole()`; identical 404 for missing vs no-access.
- **Changed / rejected:** User interrupted the first attempt and had it re-planned in plan mode before coding. Reviewer minors fixed: update race → 404 not 500, 1 MB body cap → 413, duplicate "New document" button on empty state, doc-specific vs generic 404, aria-label during delete, added app/error.tsx (installed Next 16.5 docs show `retry()` not the reviewer's suggested `reset()`). Deferred to P3: validating nested content against the Tiptap schema. Reviewer also diagnosed P1's "failing tests" as Vitest + lowercase `/d/` drive path on Windows.
- **Verified by:** verify + build green; curl: all 5 route/method combos → 401 JSON unauthenticated; Playwright as Alice/Bob/Carol: create → /docs/[id] → listed; Bob sees Q1 Roadmap as Editor (content 200, rename/delete 403); Carol as Viewer (content/rename/delete 403); stranger doc → 404 API + 404 page; bad id/empty title/empty update/bad content/malformed JSON → 400; oversized → 413; owner delete via confirm; no console errors. Test doc removed afterwards.
- **Time saved (est.):** ~35 min

### Phase 3 — Editor, toolbar, autosave, rename, viewer mode — 11:13
- **Asked AI to:** build the Tiptap editor + toolbar (useEditorState), 800 ms autosave with one request in flight, owner inline rename, viewer read-only banner; user added: validate PATCH content against the real editor schema and browser-test editor edge cases before calling it done.
- **AI produced:** components/editor/{Editor,Toolbar,TitleEditor,SaveStatus,useAutosave}.tsx, framework-free lib/editor/save-queue.ts (+9 fake-timer tests), lib/editor/validate.ts (`getSchema` + `Node.fromJSON().check()`, +5 tests) wired into the zod content schema → 400; CSS-only placeholder (no Placeholder extension); keepalive PATCH + flush on beforeunload/unmount.
- **Kept:** queue/hook split so the race logic is unit-tested; `@tiptap/core` declared explicitly (already installed transitively, same version) per user's instruction.
- **Changed / rejected:** User rejected the first plan until the Phase-2-deferred schema check and a browser stress-test list were added. Browser testing caught 2 real bugs: (1) StarterKit TrailingNode emits `update` on the first transaction after load → viewers fired a 403 autosave + false "Leave site?" prompt, editors bumped updatedAt by merely opening → now save only if the root transaction changed the doc and canEdit; (2) Escape during an in-flight rename reverted to the pre-rename title → optimistic `saved` with rollback. Empty `{type:"doc",content:[]}` is now rejected (doc requires a block); Phase 2 test updated. Reviewer (no critical/major) minors fixed: `key={doc.id}` remount, stale status from disposed queue, rename overlap (readOnly while saving), "Normal text" falsely active in lists, `role="toolbar"` → `group` (no roving tabindex), lazy schema build, larger targets, h1 title tooltip, sr-only loading, 5 more tests. Deferred: edit lost if a client-side nav save fails; newest edit lost if leaving while a save is in flight AND a newer edit is queued (user is warned); route-level role tests (P6).
- **Verified by:** verify (59 tests) + build green; Playwright: format round-trip identical HTML; fast typing with 1.5 s server latency → max 1 PATCH in flight (measured in-page; Playwright's requestfinished event misreported 2), all text persisted; all 8 toggles on/off with aria-pressed + DOM; list-in-H2 → valid listItem>paragraph, undo/redo step-exact; refresh mid-debounce and mid-request (CDP latency) both persisted; offline → Retry; Carol: no toolbar, keys inert, forced PATCH content/title 403, no prompt; Bob edits, can't rename; bad node/mark/nesting → 400; zero console errors/hydration warnings.
- **Time saved (est.):** ~45 min

### Phase 4 — Sharing API + dialog, stale-access handling, safe back link — 11:28
- **Asked AI to:** owner-only shares API (GET/POST upsert/DELETE) + GET /api/users, ShareDialog with optimistic UI + rollback; user added: handle 403/404 on save in a stale tab (clear message, read-only, never retry in a loop) and fix the deferred P3 risk ("← All documents" must save first, confirm if it can't).
- **AI produced:** 3 route files + lib/shares.ts, native `<dialog>` ShareDialog, terminal `blocked` state + `saveNow()` in save-queue (+9 tests), `DocSessionProvider` context so `BackLink` (`<Link onNavigate>`, checked against installed Next 16.5 docs) can await the queue, validation tests, route-level guard tests with mocked DB (editor/viewer 403, non-member 404, self-share/owner-removal 400).
- **Kept:** no new access Action (all share ops = `share`); idempotent DELETE; 401/403/404 on save treated as non-retryable.
- **Changed / rejected:** AI's first draft branched the banner on the error message text; changed to a typed `reason`. Reviewer (no critical/major) minors fixed: stale load could resurrect a just-removed member (load sequencing + no reload while a change is in flight); `disabled` on row controls dropped keyboard focus (→ `aria-disabled` + guards, focus to email after Remove); BackLink double-click ran twice (ref guard); `dispose()` left `saveNow()` hanging; imperative `aria-readonly` would be reset by Tiptap option refresh (→ declarative). Browser check showed React `autoFocus` is ignored by `showModal()` → explicit focus. Mock-auth cross-tab issue logged as a known limitation, not fixed (§0).
- **Verified by:** verify green (80 tests); Playwright with two isolated contexts: Bob shares Meeting notes → Carol sees it in Shared with me with Editor badge and edits → demoted → read-only after refresh → removed → gone + direct URL 404; Alice demotes Bob mid-edit → his next keystroke shows the view-only banner, editor locks, exactly one 403 and no further PATCHes; removal → "no longer have access" + Back link; back link saves a just-typed edit before leaving; forced 500 → confirm, cancel stays with Retry. The MCP harness auto-accepts dialogs, so confirm was checked by stubbing `window.confirm`. Seed shares restored.
- **Time saved (est.):** ~45 min
