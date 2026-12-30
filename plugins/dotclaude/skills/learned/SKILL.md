---
name: learned
description: Shows the rules dotclaude has learned from the user's corrections, and removes ones that are wrong.
argument-hint: "[drop <number> | on | off | now]"
disable-model-invocation: true
---

Request: $ARGUMENTS

Scripts are in `${CLAUDE_PLUGIN_ROOT}/scripts`; add `--data "${CLAUDE_PLUGIN_DATA}"` to each call.

- nothing: `node learn.mjs list`. Show the rules in the user's language, with the projects they came from.
- drop: `node learn.mjs drop <number>`. If the user described a rule instead of giving its number, list first. Dropping renumbers the rest, so drop several from the highest number down.
- on or off: `node setup.mjs learn on|off`.
- now: `node learn.mjs run --force`, then list.

A change applies from the next session.
