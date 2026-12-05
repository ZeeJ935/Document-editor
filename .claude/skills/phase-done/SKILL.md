---
name: phase-done
description: Close out an implementation phase - confirm acceptance criteria, update PLAN.md, commit, and summarize. Use when a phase from PLAN.md section 8 is finished.
---

# Phase done

1. Confirm `/verify` passed in this session after the last code change. If not, run it now.
2. Re-read the phase's acceptance criteria in `PLAN.md` §8. For each, state ✅ met (how you know) or ❌ not met (why).
3. If any decision deviated from PLAN.md, add a row to the **Decisions log** (§12) with the reason.
4. Make sure `AI_LOG.md` has an entry for this phase (run `/log-ai` if not).
5. Commit: `git add -A && git commit -m "<type>(<scope>): <summary>"` using conventional commits (feat, fix, test, docs, chore). One commit per phase is fine; never commit `.env*` except `.env.example`.
6. Reply with:
   - What now works end-to-end (2–4 bullets)
   - What was cut or deferred
   - Manual checks the user should do in the browser (numbered, ≤ 5)
   - Suggested next phase prompt from PROMPTS.md
