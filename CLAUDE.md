# dotclaude

Personal Claude Code harness, shipped as a plugin marketplace. Users get whatever version is on `main`.

- `plugins/dotclaude/` is the harness; `plugins/dotclaude-research/` is optional. Only `plugins/` is shipped.
- `bench/` decides what belongs in the harness: the same tasks with and without it, graded on the result. `bench/holdout/` is never shown to the author of an automatic change.
- `scripts/watch.mjs`, `scripts/evolve-prompt.md`, and `.github/workflows/evolve.yml` rerun that contest when Claude Code or its models change. `compat.json` records the last version reviewed. Changes that pass every check merge and ship without a person; `scripts/review-prompt.md` is what the independent reviewer holds them to.

Rules:
- Installed copies update only when `version` in a plugin's `plugin.json` changes. Raise it and add a `plugins/dotclaude/CHANGELOG.md` entry with every shipped change.
- No part is permanent. An agent, skill, or rule stays only while the benchmark shows it beats the bare model. The exceptions are things a model cannot know: learned rules, the last session, the HUD.
- Skills only the user starts set `disable-model-invocation: true`, so they cost no context.
- Hooks have no dependencies, run on macOS, Linux, and Windows, refer to files through `${CLAUDE_PLUGIN_ROOT}`, and never fail a session.
- Only `scripts/setup.mjs` edits the user's settings. The HUD reads stdin and local files (from `.claude.json` only the account's email and plan name), never tokens or the network.
- No versioned model IDs in `plugins/`. Use an alias, or leave `model` out to follow the session.
- `scripts/learn.mjs` reads the user's memory notes. What it learns stays on their computer and never goes into this repository.
- Instructions for Claude are in English. `README.md` is in Korean (`~합니다`), `README.en.md` in English; keep the two in step, and write each as a native speaker would rather than translating. No coined terms, stock AI phrasing, or translated-sounding Korean. The changelog is in Korean (`~한다`).

Check with `node --test`, `claude plugin validate --strict plugins/dotclaude`, and `node bench/run.mjs` (the last one uses tokens).
