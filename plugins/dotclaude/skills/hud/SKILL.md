---
name: hud
description: Turns the dotclaude status line (HUD) on or off. Use when the user asks to show, hide, enable, or disable the HUD or the dotclaude status line ("HUD 켜줘", "상태 표시줄 꺼줘").
argument-hint: on | off
disable-model-invocation: true
---

Run `node "${CLAUDE_PLUGIN_ROOT}/scripts/setup.mjs" hud <on|off> --data "${CLAUDE_PLUGIN_DATA}"`.

If it says another status line is already set, ask before running it again with `--force`. The change shows up in the terminal within a few seconds, without a restart.
