---
name: doctor
description: Checks the dotclaude installation and removes leftover v1 files from projects. Use when dotclaude hooks fail, updates do not arrive, or the user wants to clean up the old dotclaude ("dotclaude 점검", "v1 정리").
disable-model-invocation: true
---

# Doctor

Script: `${CLAUDE_PLUGIN_ROOT}/scripts/legacy.mjs`

1. Run `claude plugin list` and `claude plugin marketplace list`. Report the dotclaude version and whether auto-update is on: `extraKnownMarketplaces.dotclaude.autoUpdate` in `~/.claude/settings.json`, otherwise the `dotclaude` entry in `~/.claude/plugins/known_marketplaces.json`.
2. Look for v1 leftovers. `node <script> scan <directory>...` lists the projects under those directories that still have them. Without a hint from the user, scan only the current project.
3. For each project the user wants cleaned, run `node <script> clean <project>` and show the plan. It changes nothing.
4. After the user agrees, repeat it with `--apply`. Files are moved to `.claude/.dotclaude-v1-backup/`, not deleted. If git tracks them, tell the user that they now show up as changes.
