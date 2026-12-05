# SETUP_AGENT.md — set up the repo + AI agent (≈ 20 min, do before Phase 0 prompt)

## 1. Accounts (free, no card)
- GitHub · Vercel (Hobby) · Neon (created through Vercel Marketplace in step 4) · Loom (for the video)

## 2. Scaffold
```bash
npx create-next-app@latest ajaia-docs --ts --tailwind --app --eslint --use-npm
cd ajaia-docs
git init -b main   # create-next-app may already have done this
```

## 3. Drop in this kit
Copy these from the kit into the project root (merge `.claude/`):
```
PLAN.md  CLAUDE.md  PROMPTS.md  AI_LOG.md  SETUP_AGENT.md  .mcp.json
.claude/settings.json
.claude/hooks/*.mjs
.claude/agents/reviewer.md  .claude/agents/qa-verifier.md
.claude/skills/{verify,new-api-route,log-ai,phase-done}/SKILL.md
```
Then:
```bash
# Version-matched Next.js docs for coding agents (creates AGENTS.md; CLAUDE.md imports it with @AGENTS.md)
npx @next/codemod@canary agents-md
# If that command fails, create an empty AGENTS.md so the @import doesn't break.

printf '\n.env*\n!.env.example\n.claude/settings.local.json\n' >> .gitignore
git add -A && git commit -m "chore: scaffold + agent setup"
```
Hooks are Node scripts (no `jq` needed), so they work on macOS, Linux and Windows.

## 4. Database + deploy (do this NOW, not at the end)
1. Push to a new GitHub repo, import it in Vercel → Deploy (default settings).
2. Vercel project → **Storage → Create → Neon** (free plan) → connect to Production + Preview + Development. This injects `DATABASE_URL`.
3. Vercel → Settings → Environment Variables → add `SESSION_SECRET` (generate: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`).
4. Locally: `npx vercel link` then `npx vercel env pull .env.local` (gets DATABASE_URL + SESSION_SECRET).
   (Or copy the Neon connection string into `.env.local` by hand.)

## 5. Claude Code settings
- Run `claude` in the project. Approve the project MCP servers when prompted (`/mcp` to check). Neon will open an OAuth window — authorize it (optional; useful for inspecting tables). Playwright lets the QA subagent click through the app.
- `/model` → use **Opus** for planning-heavy phases (P1, P3, P4) and review; Sonnet is fine for P0, P6 docs.
- Use **plan mode** (Shift+Tab) at the start of every phase.
- `/clear` between phases. PLAN.md + CLAUDE.md are the memory.
- `/hooks` to confirm the 3 hooks loaded; `/agents` to confirm `reviewer` and `qa-verifier`; type `/` to see `verify`, `new-api-route`, `log-ai`, `phase-done`.

## 6. What each piece does (say this in your AI workflow note)
| Piece | Purpose |
|---|---|
| `CLAUDE.md` | Project rules incl. version-trap guardrails (no Prisma, no duplicate Tiptap extensions, `immediatelyRender:false`), workflow per phase |
| `PLAN.md` | Scope, API contract, access matrix, acceptance criteria — keeps every phase aligned |
| `settings.json` permissions | Auto-allow safe commands (npm scripts, git add/commit); ask before push/deploy; deny reading `.env*`, `rm -rf`, installing Prisma |
| Hook: `protect-env` | Blocks reads/edits of secret env files |
| Hook: `format` | Prettier on every edited file |
| Hook: `typecheck-on-stop` | Claude can't end a turn with TypeScript errors |
| Subagent: `reviewer` | Fresh-context review per phase (AI doesn't grade its own work) |
| Subagent: `qa-verifier` | Checks acceptance criteria incl. unhappy paths |
| Skill: `/verify` | lint + typecheck + tests + build gate |
| Skill: `/new-api-route` | Enforces auth → validate → access → act on every endpoint |
| Skill: `/log-ai` | Builds AI_LOG.md as you go → AI_WORKFLOW.md for free |
| Skill: `/phase-done` | Acceptance check, decisions log, commit, summary |
| MCP: next-devtools, Context7 | Current docs instead of stale model memory |
| MCP: Playwright | Browser-level QA |
| MCP: Neon | Inspect DB / run SQL while debugging |

## 7. Then
Open PROMPTS.md → paste **Phase 0**.
