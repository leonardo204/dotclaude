# dotclaude

[한국어](README.md) | **English**

A Claude Code plugin that remembers the corrections you make and applies them in every project. Install it once and it works everywhere, and it keeps itself up to date.

It stays out of the way of what Claude already does well. There is no required workflow and no fixed set of agents. A feature goes in only if it measurably improves results, and it comes out when a newer model no longer needs it.

## Install

You need Claude Code and Node.js 20 or later.

```bash
curl -fsSL https://raw.githubusercontent.com/leonardo204/dotclaude/main/install.sh | bash
```

This turns on automatic updates, the status line (HUD), and rule learning. The installer edits `~/.claude/settings.json` and saves the original next to it as `settings.json.dotclaude-backup`. If you already have a status line, it is left alone.

A research skill that gathers and compares sources is a separate install:

```bash
claude plugin install dotclaude-research@dotclaude
```

## Features

### Correct Claude once, not once per project

Claude Code remembers your corrections separately for each project, so you end up repeating yourself in the next one.

Once a day, dotclaude looks through those notes and turns the ones that apply everywhere into shared rules. If you have ever asked for GitHub pushes to go over SSH, a new repository gets an SSH remote too.

You are told about new rules at the start of your next session. Remove one by number with `/dotclaude:learned drop 2`, and it won't come back.

Your notes and rules are stored only on your computer. Claude does the sorting, which uses a little of your subscription. Nothing runs when there are no new corrections.

### Pick up where you left off

When you open a new session, Claude is told where the last one in that project stopped. Anything older than seven days is skipped.

When a long conversation is summarized automatically, dotclaude asks for the summary to keep your goal, the decisions and the reasons behind them, the files that changed, and whatever hasn't been checked yet.

### See your usage in the status line

```
[CC#2.1.358 · dotclaude 2.0.0] | me@example.com Max | ~/work/app (main) | $12.9 (today $1.20) | 5h:38%(3h42m) wk:12%(2d5h) | Opus high | ctx:41% | agents:2
```

| Shown | Meaning |
|-------|---------|
| `CC#2.1.358 · dotclaude 2.0.0` | Claude Code and dotclaude versions |
| `me@example.com Max` | Account and plan |
| `~/work/app (main)` | Current folder and Git branch |
| `$12.9 (today $1.20)` | Spent on this project, and today |
| `5h:38%(3h42m) wk:12%(2d5h)` | 5-hour and weekly limits used, and time until they reset |
| `Opus high` | Model and effort level |
| `ctx:41%` | Context window used |
| `agents:2` | Agents running now |

Costs are counted from when you turn the status line on and use list prices, so they may differ from your bill. If you use an API key or a provider such as Bedrock, its name appears instead of your account.

The status line never reads your login token or goes online. It does show your email address, so keep that in mind when you share your screen.

## Commands

| Command | What it does |
|---------|--------------|
| `/dotclaude:learned` | Shows the learned rules. `drop <number>` removes one; `on` and `off` control learning |
| `/dotclaude:hud on`, `/dotclaude:hud off` | Turns the status line on or off |
| `/dotclaude:doctor` | Checks the installation and cleans up files left by v1 |
| `/dotclaude:evolve` | Measures and improves dotclaude, from a clone of this repository |

## Updates

Claude Code downloads new versions by itself. It checks within ten minutes of your first message in a session, and the new version takes effect in the next session. To use it right away, run `/reload-plugins`. After an update you see a short note about what changed.

### Measured again when models change

Every week, GitHub Actions checks the Claude Code [changelog](https://github.com/anthropics/claude-code/blob/main/CHANGELOG.md) and looks for new models. If something affects dotclaude:

1. The tasks in [bench](bench) are run with and without dotclaude, and the results are graded. They include fixing bugs, adding features, writing a sales report, and reviewing documents.
2. Claude reads the scores, adds what is needed, and removes what doesn't help.
3. The new version is compared with the previous one on the same tasks, plus some that Claude was not shown in step 2.
4. If every condition below is met, the new version ships automatically. Otherwise it waits as a pull request for a person to decide.

The conditions:

- The score is no lower than the previous version's.
- If the score is unchanged, the instructions given to Claude have not grown and the cost has not risen by more than 15%.
- All tests pass on macOS, Linux, and Windows.
- A separate Claude that took no part in the change has reviewed and approved it.
- Only permitted files were edited, and existing tasks were not touched.

### Results so far

We took the v1 approach, with three agents, two skills, and a set of working principles, and ran nine tasks on Opus and Sonnet. The scores were almost the same as without dotclaude, and the agents were never used. Version 2.0.0 removed all of them.

Most of these tasks turned out to be easy, with scores close to perfect. Whether the same holds for harder work hasn't been tested yet.

## Moving from v1

v1 copied files into each project's `.claude/` folder. If they are still there, v1 and v2 both run, so clean them up.

Install v2, run `/dotclaude:doctor`, and tell it which folders to clean. It shows you what it will move first and, once you agree, moves the files to `.claude/.dotclaude-v1-backup/`. Your own agents, hooks, and permission settings are left as they are.

| v1 | v2 |
|----|----|
| Context database | Replaced by Claude Code's auto memory and session pickup |
| Seven agents | Removed. Claude creates its own when it needs them |
| `/dotclaude-init`, `/dotclaude-update` | No longer needed |
| HUD | Still here. It no longer reads your login token |
| Telegram notifications | Removed |

The v1 code is available at the [`v1-final`](https://github.com/leonardo204/dotclaude/tree/v1-final) tag.

## Uninstall

Turn the status line off first with `/dotclaude:hud off`, then run:

```bash
claude plugin uninstall dotclaude@dotclaude
claude plugin marketplace remove dotclaude
```

## Running your own copy

To run the automatic improvements in a fork, set up two things:

1. Run `claude setup-token` on your computer and add the token under **Settings → Secrets and variables → Actions** as `CLAUDE_CODE_OAUTH_TOKEN`. It expires after one year.
2. Under **Settings → Actions → General**, turn on **Allow GitHub Actions to create and approve pull requests**.

Measuring and editing use the subscription of the account that created the token. Without a token, you only get an issue listing the changes to review.

To stop automatic releases, set the repository variable `AUTO_MERGE` to `false`. If a bad version ships, revert the commit, raise the version number, and push. Existing installations ignore a version number they already have.

Development rules are in [CLAUDE.md](CLAUDE.md). Run the tests with `node --test`.
