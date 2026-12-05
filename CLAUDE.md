# CLAUDE.md — project instructions for Claude Code

@AGENTS.md

## What this is
Ajaia Docs: a lightweight collaborative document editor built for a timed assessment.
**PLAN.md is the source of truth** for scope, architecture, API contract, access model and phases. Read it at the start of every phase. Do not build anything listed as out of scope.

## Stack (pinned — do not substitute or "upgrade")
- Next.js 16 App Router, TypeScript strict, Tailwind v4 (+ `@tailwindcss/typography`)
- Tiptap v3 (`@tiptap/react`, `@tiptap/pm`, `@tiptap/starter-kit`, `@tiptap/html`)
- Drizzle ORM 0.45.x + drizzle-kit + `@neondatabase/serverless` (neon-http driver) on Neon Postgres
- zod, mammoth, marked, Vitest

## Hard rules (these come from real version traps — do not ignore)
1. **Never install or import Prisma** (`prisma`, `@prisma/*`). We use Drizzle.
2. **Never install `@tiptap/extension-underline` or `@tiptap/extension-link`** — StarterKit v3 already includes them; duplicates cause warnings.
3. `useEditor({ immediatelyRender: false, ... })` always. Editor lives in a `"use client"` component.
4. The Tiptap extension list lives in `lib/editor/extensions.ts` and is shared by the editor AND the server import (`generateJSON`). Never define it twice.
5. **Every** API route: `requireUser()` → zod-validate input → `getAccess()` / `can()` from `lib/access.ts` → act. Non-members get 404. Use the `/new-api-route` skill.
6. All API errors use the shape in PLAN.md §4 via `lib/http.ts`. No raw `throw` reaching the client.
7. All routes run on the Node runtime (no `export const runtime = 'edge'`).
8. Store document content as Tiptap JSON (`jsonb`). Never store HTML.
9. Never read, print or edit `.env*` files except `.env.example`. Ask me for values.
10. Before using any library API, confirm it against the **installed** version (its type definitions in node_modules, Next.js docs via AGENTS.md, or Context7) instead of trusting the plan or memory.
11. If a library/API problem takes more than ~10 minutes, STOP and propose a cut or a simpler approach. Do not keep debugging.
12. Follow PLAN.md §0 priority tiers. Tier 1 must work before Tier 2 starts; Tier 3 only when everything else is stable and deployed. Never polish mock auth. Editor quality beats sharing extras.

## Commands
- `npm run dev` — dev server
- `npm run verify` — lint + typecheck + tests (must pass before every commit)
- `npm test` — Vitest
- `npm run db:generate` / `npm run db:migrate` / `npm run db:seed`

## Workflow per phase
1. Start in **plan mode**: restate the phase goal, list files to create/change, and the acceptance criteria from PLAN.md §8. Wait for approval.
2. Implement in small, reviewable steps. Prefer editing existing files over new abstractions.
3. Run `/verify`. Fix until green.
4. Ask the `reviewer` subagent to review the diff for this phase; fix critical/major findings.
5. Run `/log-ai` to record notable AI decisions (what you generated, what I changed/rejected, how it was verified).
6. Run `/phase-done` to commit with a conventional message and summarize.

## Code style
- Small files, named exports, no default exports except Next.js pages/layouts.
- Server Components for reads; client components only where interactivity needs it.
- No `any`. Narrow `unknown` with zod.
- UI: accessible labels on all buttons (aria-label for icon buttons), visible focus states, active state on toolbar buttons.
- Comments explain *why*, not *what*.

## Definition of done (any task)
Works on a fresh `npm run dev` with seeded data, `npm run verify` green, no console errors, error paths show a human-readable message.
