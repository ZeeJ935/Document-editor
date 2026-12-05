---
name: verify
description: Run the project's quality gate (lint, typecheck, tests) and fix failures. Use before every commit and at the end of every phase.
---

# Verify

1. Run `npm run verify` (lint → `tsc --noEmit` → `vitest run`).
2. If anything fails:
   - Fix the root cause in source code. Do **not** weaken tests, add `// @ts-ignore`, `eslint-disable`, or `any` to make it pass.
   - Re-run until green. If a failure is genuinely out of scope for the current phase, stop and tell the user instead of hacking around it.
3. Also run `npm run build` at the end of a phase (it catches Server/Client Component boundary errors that `tsc` misses).
4. Report: one line per check with pass/fail, and what you fixed.
