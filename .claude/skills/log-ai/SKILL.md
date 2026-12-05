---
name: log-ai
description: Append an entry to AI_LOG.md recording how AI was used in the step just finished (what was generated, what the human changed or rejected, how it was verified). Use at the end of every phase and whenever a notable AI mistake was caught.
---

# Log AI usage

Append (never overwrite) to `AI_LOG.md` using this format:

```markdown
### <Phase / step> — <HH:MM>
- **Asked AI to:** <one line>
- **AI produced:** <files / approach, one line>
- **Kept:** <what was accepted as-is>
- **Changed / rejected:** <specific thing + why> (write "none" only if truly none)
- **Verified by:** <tests run, manual check, build, reviewer subagent finding>
- **Time saved (est.):** <e.g. ~20 min>
```

Rules:
- Be specific and honest. "Rejected `@tiptap/extension-underline` install — already in StarterKit v3" is good. "Improved code" is useless.
- Include reviewer-subagent findings that led to fixes — these are the best evidence of judgment.
- If the user tells you what they changed, record it in their words.
- Keep each entry under ~8 lines. AI_WORKFLOW.md will be written from this log at the end.
