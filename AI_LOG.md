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
