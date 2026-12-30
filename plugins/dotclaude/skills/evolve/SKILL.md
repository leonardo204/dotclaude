---
name: evolve
description: Measures the dotclaude harness against the bare model and improves it. Use in a clone of the dotclaude repository when the user asks to update, improve, or modernize the harness ("하네스 업데이트", "새 모델에 맞춰줘").
disable-model-invocation: true
---

# Evolve

This works on the dotclaude source repository, not on the installed copy. If the current directory has no `scripts/evolve-prompt.md`, ask where the clone is.

1. Run `node scripts/watch.mjs --out /tmp/dotclaude-evolve.json`. It compares the last reviewed Claude Code version with the newest one.
2. Run `node bench/run.mjs --variants bare,full,parts --out /tmp/dotclaude-bench.json` in the background. Tell the user first that this uses tokens.
3. Follow `scripts/evolve-prompt.md` with both reports. Do this even without relevant release changes if the user wants something improved.
4. Show the user the diff and what was checked. Do not commit unless asked.
