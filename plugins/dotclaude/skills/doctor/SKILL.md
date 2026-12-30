---
name: doctor
description: Checks the dotclaude installation and moves a computer from v1 to v2.
argument-hint: "[folder with projects ...]"
disable-model-invocation: true
---

# Doctor

Folders to search: $ARGUMENTS
Script: `${CLAUDE_PLUGIN_ROOT}/scripts/legacy.mjs`

1. Run `claude plugin list` and `claude plugin marketplace list`. Report the dotclaude version and whether auto-update is on: `extraKnownMarketplaces.dotclaude.autoUpdate` in `~/.claude/settings.json`, otherwise the `dotclaude` entry in `~/.claude/plugins/known_marketplaces.json`.
2. Look for v1. Always check the home folder with `node <script> clean "$HOME"`, which also covers `~/.claude`. For projects, run `node <script> scan <folder>...` on the folders given, or on the current project if none were, then `node <script> clean <project>` for each one found. None of this changes anything.
3. Show the user one plan for everything found, and ask once. If nothing was found, say so and stop.
4. After the user agrees, repeat each `clean` with `--apply`, the home folder first. Files are moved to `.claude/.dotclaude-v1-backup/`, not deleted. If git tracks them, tell the user that they now show up as changes.
5. Where the script says `review`, read that CLAUDE.md. It tells Claude to use agents, commands, and a database that no longer exist. Propose removing those parts, and the `ref-docs/` files that only describe v1 (agent-delegation, context-db, context-monitor, hooks, setup). Keep what the user wrote, including general rules they may still want. Edit after the user agrees, and save the original in the backup folder first.
6. Report what was moved, what is left, and that open sessions must be restarted.
