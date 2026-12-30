# dotclaude

[한국어](README.md) | **English**

[![CI](https://github.com/leonardo204/dotclaude/actions/workflows/ci.yml/badge.svg)](https://github.com/leonardo204/dotclaude/actions/workflows/ci.yml) [![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

A Claude Code plugin that takes a correction you made once and applies it in every project.

- **Learned rules:** turns the corrections you make in single projects into rules for all of them.
- **Session pickup:** tells a new session where the last one stopped.
- **Status line:** shows usage, cost, model, and versions on one line.
- **Automatic updates:** installs new versions by itself. When a new model comes out, it is measured again and features that no longer help are removed.

## Contents

[Install](#install) · [Migrate from v1](#migrate-from-v1) · [Features](#features) · [Commands](#commands) · [Updates](#updates) · [Run your own copy](#run-your-own-copy) · [Uninstall](#uninstall) · [License](#license)

## Install

You need Claude Code and Node.js 20 or later.

```bash
curl -fsSL https://raw.githubusercontent.com/leonardo204/dotclaude/main/install.sh | bash
```

Open a new Claude Code session and it's ready. Your previous settings are backed up to `~/.claude/settings.json.dotclaude-backup`.

For multi-source research, add:

```bash
claude plugin install dotclaude-research@dotclaude
```

## Migrate from v1

If v1 files are still around, v1 and v2 both run. To clean up:

1. Run the install command above. You don't have to remove v1 first.
2. Open a new Claude Code session and point the command at the folder that holds your projects:

   ```
   /dotclaude:doctor ~/work
   ```

3. Review the list and confirm. It covers your home folder (`~/.claude`) and every project under the folder you gave.
4. Restart any Claude Code sessions that were open.

Nothing is deleted. Files move to a `.claude/.dotclaude-v1-backup/` folder in each location, and you can move them back to undo. For v1 instructions left in a `CLAUDE.md`, you see the proposed edit and decide.

### What changed

| v1 | v2 |
|----|----|
| `/dotclaude-init`, `/dotclaude-update` | Not needed. One install covers every project |
| Seven agents | Removed. Claude creates its own when it needs them |
| Context database | Replaced by Claude Code's auto memory and session pickup. Your old database stays in the backup folder |
| HUD | Still here. Cost tracking starts over |
| Telegram notifications | Removed |

The v1 code is at the [`v1-final`](https://github.com/leonardo204/dotclaude/tree/v1-final) tag.

## Features

### Learned rules

Once a day, dotclaude looks at the corrections Claude Code has saved for each project and keeps the ones that apply everywhere. You hear about new rules at the start of your next session.

> Example: if you once asked for GitHub pushes to go over SSH, a new repository gets an SSH remote too.

- Remove a rule with `/dotclaude:learned drop <number>`. It won't come back.
- Notes and rules are stored only on your computer.
- It uses a little of your subscription, and only when there is a new correction.

### Session pickup

A new session is told what you were working on if it was within the last seven days. When a long conversation is summarized, your goal, the reasons behind decisions, changed files, and unverified work are kept.

### Status line

```
[CC#2.1.358 · dotclaude 2.0.1] | me@example.com Max | ~/work/app (main) | $12.9 (today $1.20) | 5h:38%(3h42m) wk:12%(2d5h) | Opus high | ctx:41% | agents:2
```

| Shown | Meaning |
|-------|---------|
| `me@example.com Max` | Account and plan |
| `$12.9 (today $1.20)` | Spent on this project, and today (estimated at list price) |
| `5h` / `wk` | 5-hour and weekly limits used, and time until they reset |
| `ctx` | Context window used |
| `agents` | Agents running now |

Your email address is visible, so take care when sharing your screen. Your login token is never read.

## Commands

| Command | What it does |
|---------|--------------|
| `/dotclaude:learned` | Shows and removes rules. `on` and `off` control learning |
| `/dotclaude:hud on`, `/dotclaude:hud off` | Turns the status line on or off |
| `/dotclaude:doctor [folder]` | Checks the installation and cleans up v1 files |
| `/dotclaude:evolve` | Measures and improves dotclaude, from a clone of this repository |

## Updates

New versions install by themselves and take effect in the next session. To switch right away, run `/reload-plugins`.

This is how a new version is made:

```mermaid
flowchart LR
    A[New model or<br>Claude Code change] --> B[Compare results with<br>and without dotclaude]
    B --> C[Claude adds, edits,<br>or removes features]
    C --> D{Compare with the<br>previous version,<br>test, review}
    D -->|Pass| E[Ships automatically]
    D -->|Fail| F[Stays a PR for<br>a person to decide]
```

The check is weekly and goes further only when something relevant changed. Results are measured on the tasks in [bench](bench). A version does not ship if the score drops, or if cost or instructions grow without a better score.

That is also why 2.0.0 has no fixed agents or workflow: on nine tasks with Opus and Sonnet, scores were almost the same without them. Many of those tasks were easy, so harder work still needs testing.

## Run your own copy

To run the automatic improvements in a fork:

1. Create a token with `claude setup-token` and add it under **Settings → Secrets and variables → Actions** as `CLAUDE_CODE_OAUTH_TOKEN`. It expires after one year.
2. Under **Settings → Actions → General**, turn on **Allow GitHub Actions to create and approve pull requests**.

| To | Do this |
|----|---------|
| Stop automatic releases | Set the repository variable `AUTO_MERGE` to `false` |
| Undo a bad version | Revert the commit, raise the version number, and push |
| Run the tests | `node --test` |

Development rules are in [CLAUDE.md](CLAUDE.md).

## Uninstall

Turn the status line off with `/dotclaude:hud off`, then run:

```bash
claude plugin uninstall dotclaude@dotclaude
claude plugin marketplace remove dotclaude
```

## License

[MIT](LICENSE)
