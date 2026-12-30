#!/usr/bin/env bash
# Installs dotclaude as a Claude Code plugin, with automatic updates, learning, and the HUD turned on.
# DOTCLAUDE_SOURCE overrides where it is installed from (for testing a clone).
set -euo pipefail

SOURCE="${DOTCLAUDE_SOURCE:-leonardo204/dotclaude}"
CONFIG_DIR="${CLAUDE_CONFIG_DIR:-$HOME/.claude}"

for tool in claude node; do
  command -v "$tool" >/dev/null || { echo "$tool is required but was not found." >&2; exit 1; }
done

claude plugin marketplace add "$SOURCE" </dev/null
claude plugin install dotclaude@dotclaude </dev/null

setup=$(node -p 'require(process.argv[1]).plugins["dotclaude@dotclaude"].at(-1).installPath' \
  "$CONFIG_DIR/plugins/installed_plugins.json")/scripts/setup.mjs
node "$setup" auto-update
node "$setup" hud on
node "$setup" learn on

echo "dotclaude is installed. Start a new Claude Code session to use it."
